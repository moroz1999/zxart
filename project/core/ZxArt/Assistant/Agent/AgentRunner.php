<?php

declare(strict_types=1);

namespace ZxArt\Assistant\Agent;

use Exception;
use JsonException;
use RuntimeException;
use Symfony\Component\Serializer\Encoder\JsonEncode;
use Symfony\Component\Serializer\SerializerInterface;
use Throwable;
use ZxArt\Assistant\Actions\Action;
use ZxArt\Assistant\Actions\Arguments;
use ZxArt\Assistant\Actions\ReadAction;
use ZxArt\Assistant\Actions\ToolRegistry;
use ZxArt\Assistant\Chat\Dbal\ConversationsDbal;
use ZxArt\Assistant\Chat\Dbal\MessagesDbal;
use ZxArt\Assistant\Chat\Dbal\PlansDbal;
use ZxArt\Assistant\Chat\Dbal\RunsDbal;
use ZxArt\Assistant\Chat\MessageKind;
use ZxArt\Assistant\Chat\MessageRole;
use ZxArt\Assistant\Chat\RunStatus;
use ZxArt\Assistant\Llm\LlmClient;
use ZxArt\Assistant\Llm\LlmException;
use ZxArt\Assistant\Llm\LlmMessageDto;
use ZxArt\Assistant\Llm\LlmRole;
use ZxArt\Assistant\Llm\LlmToolCallDto;
use ZxArt\Assistant\Llm\LlmToolDto;
use ZxArt\Shared\Images\ImageDto;

/**
 * One chat run: asks the model, calls the read actions it asks for and feeds the
 * results back until it answers in prose or proposes a plan. Every step is
 * stored as a message first, so the panel shows the run as it goes.
 *
 * Write actions are not offered; the model reaches them only through
 * `propose_plan`. A failed call is told to the model, which may try again.
 * A stop the user asked for is honoured before the next step. What the user
 * writes meanwhile is read before the next step too, and a run about to end
 * goes on when there is something it has not read.
 */
final readonly class AgentRunner
{
    public function __construct(
        private LlmClient $llm,
        private ToolRegistry $tools,
        private SerializerInterface $serializer,
        private ConversationHistory $history,
        private PlanProposer $planProposer,
        private WriteToolCatalogue $writeTools,
        private ConversationsDbal $conversations,
        private MessagesDbal $messages,
        private RunsDbal $runs,
        private PlansDbal $plans,
        private int $maxSteps = 80,
        private int $timeLimitSeconds = 300,
    ) {
    }

    /**
     * @throws Throwable what nobody expected; the run is marked failed first
     */
    public function run(int $runId): void
    {
        $run = $this->runs->find($runId) ?? throw new RuntimeException("There is no run $runId");
        $conversationId = $run->conversationId;
        try {
            $this->loop($runId, $conversationId);
        } catch (LlmException $exception) {
            $this->fail($runId, $conversationId, $exception->getMessage());
        } catch (Throwable $throwable) {
            $this->fail($runId, $conversationId, 'The assistant failed: ' . $throwable->getMessage());
            throw $throwable;
        }
    }

    /**
     * @throws LlmException
     * @throws JsonException
     */
    private function loop(int $runId, int $conversationId): void
    {
        $startedAt = time();
        $messages = $this->messages->findAfter($conversationId, 0);
        $context = $this->history->build($messages);
        $readSeq = $messages === [] ? 0 : $messages[array_key_last($messages)]->seq;
        $this->runs->markRead($runId, $readSeq);
        $tools = $this->offeredTools();
        for ($step = 1; $step <= $this->maxSteps; $step++) {
            if ($this->runs->find($runId)?->stopRequested === true) {
                $this->store($conversationId, MessageKind::Stopped, 'Stopped by the user', null);
                $this->runs->finish($runId, RunStatus::Stopped, null, time());
                return;
            }
            if (time() - $startedAt > $this->timeLimitSeconds) {
                throw new LlmException('The assistant took longer than ' . intdiv($this->timeLimitSeconds, 60) . ' minutes and was stopped');
            }
            $unread = $this->messages->findFromUserAfter($conversationId, $readSeq);
            if ($unread !== []) {
                array_push($context, ...$this->history->tell($unread));
                $readSeq = $unread[array_key_last($unread)]->seq;
                $this->runs->markRead($runId, $readSeq);
            }
            $reply = $this->llm->complete($context, $tools, $conversationId, $runId);
            $this->runs->recordStep($runId, $reply->tokensIn, $reply->tokensOut);
            if ($reply->text !== '') {
                $this->store($conversationId, MessageKind::Text, $reply->text, null);
            }
            if ($reply->text !== '' || $reply->toolCalls !== []) {
                $context[] = new LlmMessageDto(LlmRole::Assistant, $reply->text, $reply->toolCalls);
            }
            if ($reply->toolCalls === []) {
                if ($this->finishIfAllRead($runId, $conversationId, $readSeq, RunStatus::Done)) {
                    return;
                }
                continue;
            }
            $images = [];
            $planProposed = false;
            foreach ($reply->toolCalls as $call) {
                if ($call->name === PlanProposer::TOOL_NAME) {
                    [$planProposedNow, $told] = $this->proposePlan($conversationId, $call);
                    $planProposed = $planProposed || $planProposedNow;
                } elseif ($call->name === WriteToolCatalogue::TOOL_NAME) {
                    $told = $this->describeWriteTool($conversationId, $call);
                } else {
                    $told = $this->callTool($conversationId, $call, $images);
                }
                $context[] = new LlmMessageDto(LlmRole::Tool, $told, toolCallId: $call->id);
            }
            if ($planProposed && $this->finishIfAllRead($runId, $conversationId, $readSeq, RunStatus::WaitingApproval)) {
                return;
            }
            if ($images !== []) {
                $context[] = new LlmMessageDto(LlmRole::User, 'The images the tools returned.', images: $images);
            }
        }

        throw new LlmException("The assistant took more than {$this->maxSteps} steps and was stopped");
    }

    /**
     * Ends the run unless the user has written what it has not read; a plan it
     * has just proposed is dropped then.
     *
     * @return bool whether the run has ended
     * @throws JsonException
     */
    private function finishIfAllRead(int $runId, int $conversationId, int $readSeq, RunStatus $status): bool
    {
        return $this->conversations->locked($conversationId, function () use ($runId, $conversationId, $readSeq, $status): bool {
            if ($this->messages->findFromUserAfter($conversationId, $readSeq) !== []) {
                $this->plans->supersedeProposed($conversationId);
                return false;
            }
            $this->runs->finish($runId, $status, null, time());

            return true;
        });
    }

    /**
     * @return array{bool, string} whether the plan is proposed, and what the model is told
     */
    private function proposePlan(int $conversationId, LlmToolCallDto $call): array
    {
        try {
            $plan = $this->planProposer->propose($conversationId, $call->id, $call->arguments);
            return [true, PlanProposer::proposedNote($plan->id)];
        } catch (PlanRefusedException $exception) {
            $told = 'Error: ' . $exception->getMessage();
            $this->storeCall($conversationId, $call, $told, true);
            return [false, $told];
        }
    }

    /**
     * @return string what the model is told
     * @throws JsonException
     */
    private function describeWriteTool(int $conversationId, LlmToolCallDto $call): string
    {
        try {
            $told = $this->writeTools->describe($call->arguments);
        } catch (PlanRefusedException $exception) {
            $told = 'Error: ' . $exception->getMessage();
            $this->storeCall($conversationId, $call, $told, true);
            return $told;
        }
        $this->storeCall($conversationId, $call, $told, false);

        return $told;
    }

    /**
     * @param list<ImageDto> $images collects the images the call returns
     * @return string what the model is told
     */
    private function callTool(int $conversationId, LlmToolCallDto $call, array &$images): string
    {
        try {
            $result = $this->read($this->tools->get($call->name), $call);
        } catch (Exception $exception) {
            $told = 'Error: ' . $exception->getMessage();
            $this->storeCall($conversationId, $call, $told, true);
            return $told;
        }
        if ($result instanceof ImageDto) {
            $images[] = $result;
            $told = 'The image is shown in the next message.';
        } else {
            $told = $this->serializer->serialize($result, 'json', [JsonEncode::OPTIONS => JSON_UNESCAPED_UNICODE]);
        }
        $this->storeCall($conversationId, $call, $told, false);

        return $told;
    }

    /**
     * @throws Exception
     */
    private function read(Action $tool, LlmToolCallDto $call): object
    {
        if ($tool instanceof ReadAction) {
            return $tool->read(Arguments::parse($call->arguments, $tool->schema()));
        }

        throw new PlanRefusedException("{$call->name} changes the site; propose it in a plan");
    }

    /**
     * @return list<LlmToolDto>
     */
    private function offeredTools(): array
    {
        $offered = [];
        foreach ($this->tools->all() as $tool) {
            if ($tool instanceof ReadAction) {
                $offered[] = new LlmToolDto($tool->name(), $tool->description(), Arguments::schema($tool->schema()));
            }
        }
        $offered[] = $this->writeTools->describeTool();
        $offered[] = $this->planProposer->tool();

        return $offered;
    }

    private function storeCall(int $conversationId, LlmToolCallDto $call, string $result, bool $failed): void
    {
        $this->store($conversationId, MessageKind::ToolCall, $call->name, [
            'callId' => $call->id,
            'tool' => $call->name,
            'arguments' => $call->arguments,
            'result' => $result,
            'failed' => $failed,
        ]);
    }

    /**
     * @param array<array-key, mixed>|null $payload
     */
    private function store(int $conversationId, MessageKind $kind, string $text, ?array $payload): void
    {
        $now = time();
        $this->messages->append($conversationId, MessageRole::Assistant, $kind, $text, $payload, $now);
        $this->conversations->touch($conversationId, $now);
    }

    private function fail(int $runId, int $conversationId, string $error): void
    {
        $this->store($conversationId, MessageKind::Error, $error, null);
        $this->runs->finish($runId, RunStatus::Failed, $error, time());
    }
}
