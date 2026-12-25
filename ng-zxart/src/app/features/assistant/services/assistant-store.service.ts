import {HttpErrorResponse} from '@angular/common/http';
import {Injectable} from '@angular/core';
import {BehaviorSubject, combineLatest, concat, EMPTY, from, Observable, of, timer} from 'rxjs';
import {catchError, distinctUntilChanged, exhaustMap, map, shareReplay, startWith, switchMap, tap} from 'rxjs/operators';
import {AssistantDataApiService} from '../../../shared/api/assistant-data-api.service';
import {AssistantConversationSummary, AssistantPlan, AssistantRun, AssistantState} from '../../../shared/models/assistant-data';
import {AssistantView} from '../models/assistant-view';
import {AssistantPageContextService} from './assistant-page-context.service';
import {AssistantOutgoingMessage, AssistantViewInput, buildAssistantView} from './assistant-view';
import {AssistantMarkdownRenderer, createAssistantMarkdown} from './assistant-markdown';

const FAST_POLL_MS = 2000;
const START_POLL_LIMIT = 5;

interface StoreState extends AssistantViewInput {
  outgoing: AssistantOutgoingMessage[];
  lastSeq: number;
  runPending: boolean;
  /** The last run a poll has seen. */
  observedRunId: number | null;
  startPollsLeft: number;
  /** The error tells of a message given back; the polls keep it. */
  sendFailed: boolean;
}

/**
 * The open conversation: its messages merged by `seq`, its plans and run as the
 * last poll reported them. It starts on a new conversation, which is created
 * on the first message.
 */
@Injectable({providedIn: 'root'})
export class AssistantStore {
  private readonly state: BehaviorSubject<StoreState>;
  private readonly conversations = new BehaviorSubject<AssistantConversationSummary[]>([]);
  private readonly draft = new BehaviorSubject<string>('');
  /** The conversation being created for the messages sent to a new one. */
  private creation: Observable<number> | null = null;
  private lastOutgoingId = 0;

  /** The message being written; it outlives the panel being closed. */
  readonly draft$ = this.draft.asObservable();

  /** The user's conversations as last loaded by {@see loadConversations}. */
  readonly conversations$ = this.conversations.asObservable();

  readonly view$: Observable<AssistantView>;

  /**
   * While subscribed: fetches a conversation once when it is opened, then
   * every 2 s while a run is active. Sending starts at most five polls before
   * its response arrives, so a server that keeps the POST open cannot prevent
   * the run from being observed.
   */
  readonly polling$: Observable<void>;

  constructor(
    private readonly api: AssistantDataApiService,
    private readonly pageContext: AssistantPageContextService,
  ) {
    this.state = new BehaviorSubject<StoreState>(this.emptyState(null));
    // Markdown arrives in a chunk of its own; until then prose is plain text
    const markdown$: Observable<AssistantMarkdownRenderer | null> = from(import('marked')).pipe(
      map(markedModule => createAssistantMarkdown(markedModule)),
      catchError(() => of(null)),
      startWith(null),
      shareReplay({bufferSize: 1, refCount: false}),
    );
    this.view$ = combineLatest([this.state, markdown$]).pipe(map(([state, markdown]) => buildAssistantView(state, markdown)));
    this.polling$ = this.state.pipe(
      map(state => state.conversationId),
      distinctUntilChanged(),
      switchMap(conversationId => conversationId === null ? EMPTY : concat(
        this.refresh(),
        this.state.pipe(
          map(state => state.activeRun !== null || state.startPollsLeft > 0),
          distinctUntilChanged(),
          switchMap(active => active ? timer(0, FAST_POLL_MS) : EMPTY),
          exhaustMap(() => this.refresh()),
        ),
      )),
    );
  }

  /** Fetches what is new in the conversation. */
  refresh(): Observable<void> {
    const {conversationId, lastSeq} = this.state.getValue();
    if (conversationId === null) {
      return of(undefined);
    }
    return this.api.get(conversationId, lastSeq).pipe(
      tap(response => this.merge(response)),
      map(() => undefined),
      catchError((error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 404) {
          this.startNew();
        } else {
          this.fail(error);
        }
        return EMPTY;
      }),
    );
  }

  setDraft(text: string): void {
    this.draft.next(text);
  }

  /**
   * Sends the message being written. It leaves the draft and joins the stream
   * at once — the server may answer only when the run is over — and comes back
   * to the draft when sending fails. While a run works, that run reads it.
   */
  send(): Observable<void> {
    const text = this.draft.getValue().trim();
    if (text === '') {
      return EMPTY;
    }
    const page = this.pageContext.current();
    const outgoing = this.addOutgoing(text);
    this.draft.next('');
    let target: number | null = null;
    return this.conversationId().pipe(
      switchMap(conversationId => {
        target = conversationId;
        this.startMessage(conversationId);
        return this.api.send(conversationId, text, page).pipe(
          tap(sent => this.finishMessage(conversationId, sent.runId)),
        );
      }),
      map(() => undefined),
      catchError((error: unknown) => {
        this.failMessage(target, outgoing, error);
        return EMPTY;
      }),
    );
  }

  /** Opens a new conversation with the text to send, above what was being written. */
  startWith(text: string): void {
    this.startNew();
    this.putBeforeDraft(text);
  }

  /** Shows the run as started at once, as sending does: the plan locks and the polling begins. */
  approvePlan(planId: number): Observable<void> {
    const conversationId = this.state.getValue().conversationId;
    if (conversationId === null) {
      return EMPTY;
    }
    this.startRunRequest();
    return this.api.approvePlan(planId).pipe(
      tap(started => this.finishRunRequest(started.runId, 'execute')),
      map(() => undefined),
      catchError((error: unknown) => {
        this.cancelRunRequest();
        this.fail(error);
        return EMPTY;
      }),
    );
  }

  /** Ends a proposed plan unrun, then fetches the note the cancelling left. */
  cancelPlan(planId: number): Observable<void> {
    return this.api.cancelPlan(planId).pipe(
      switchMap(() => this.refresh()),
      catchError((error: unknown) => {
        this.fail(error);
        return EMPTY;
      }),
    );
  }

  loadConversations(): Observable<void> {
    return this.api.list().pipe(
      tap(conversations => this.conversations.next(conversations)),
      map(() => undefined),
      catchError((error: unknown) => {
        this.fail(error);
        return EMPTY;
      }),
    );
  }

  /** Opens another conversation; the poll fetches it. */
  select(conversationId: number): void {
    this.creation = null;
    this.state.next(this.emptyState(conversationId));
  }

  delete(conversationId: number): Observable<void> {
    return this.api.delete(conversationId).pipe(
      tap(() => {
        if (this.state.getValue().conversationId === conversationId) {
          this.startNew();
        }
      }),
      switchMap(() => this.loadConversations()),
      catchError((error: unknown) => {
        this.fail(error);
        return EMPTY;
      }),
    );
  }

  stop(): Observable<void> {
    const conversationId = this.state.getValue().conversationId;
    if (conversationId === null) {
      return EMPTY;
    }
    return this.api.stop(conversationId).pipe(
      tap(() => this.markStopping()),
      map(() => undefined),
      catchError((error: unknown) => {
        this.fail(error);
        return EMPTY;
      }),
    );
  }

  startNew(): void {
    this.creation = null;
    this.state.next(this.emptyState(null));
  }

  /**
   * The open conversation, or a new one created for its first messages. It is
   * opened together with the run it waits for ({@see startMessage}): opening it
   * fetches it, and a fetch sent alongside the message would answer it without
   * the run and stop the polling.
   */
  private conversationId(): Observable<number> {
    const current = this.state.getValue().conversationId;
    if (current !== null) {
      return of(current);
    }
    if (this.creation === null) {
      const creation: Observable<number> = this.api.create().pipe(
        tap(conversation => {
          // the user may have opened another conversation meanwhile
          if (this.creation === creation) {
            this.creation = null;
            this.state.next({
              ...this.state.getValue(),
              conversationId: conversation.id,
              runPending: true,
              startPollsLeft: START_POLL_LIMIT,
            });
          }
        }),
        map(conversation => conversation.id),
        shareReplay({bufferSize: 1, refCount: false}),
      );
      this.creation = creation;
    }
    return this.creation;
  }

  private addOutgoing(text: string): AssistantOutgoingMessage {
    const state = this.state.getValue();
    const outgoing = {id: --this.lastOutgoingId, text, queued: state.activeRun !== null || state.runPending};
    this.state.next({...state, outgoing: [...state.outgoing, outgoing], error: null, sendFailed: false});
    return outgoing;
  }

  private startMessage(conversationId: number): void {
    const state = this.state.getValue();
    if (state.conversationId === conversationId && state.activeRun === null && !state.runPending) {
      this.state.next({...state, runPending: true, startPollsLeft: START_POLL_LIMIT});
    }
  }

  private finishMessage(conversationId: number, runId: number | null): void {
    const state = this.state.getValue();
    if (state.conversationId !== conversationId) {
      return;
    }
    if (runId !== null) {
      this.finishRunRequest(runId, 'chat');
      return;
    }
    // a run the panel may not have seen reads the message: look for it
    this.state.next({...state, runPending: false, startPollsLeft: state.activeRun === null ? START_POLL_LIMIT : 0});
  }

  /** Gives the message back, unless a poll has shown that it arrived after all. */
  private failMessage(conversationId: number | null, message: AssistantOutgoingMessage, error: unknown): void {
    const state = this.state.getValue();
    if (conversationId === null) {
      this.creation = null;
    }
    if (state.conversationId !== conversationId) {
      this.putBeforeDraft(message.text);
      return;
    }
    if (!state.outgoing.includes(message)) {
      this.state.next({...state, runPending: false});
      return;
    }
    this.state.next({
      ...state,
      outgoing: state.outgoing.filter(item => item !== message),
      runPending: false,
      startPollsLeft: 0,
    });
    this.putBeforeDraft(message.text);
    this.fail(error);
    this.state.next({...this.state.getValue(), sendFailed: true});
  }

  private putBeforeDraft(text: string): void {
    const written = this.draft.getValue();
    this.draft.next(written.trim() === '' ? text : `${text}\n${written}`);
  }

  private merge(response: AssistantState): void {
    const state = this.state.getValue();
    if (response.conversationId !== state.conversationId) {
      return;
    }
    const known = new Set(state.messages.map(message => message.seq));
    const appended = response.messages.filter(message => !known.has(message.seq));
    const plans: Record<number, AssistantPlan> = {};
    for (const plan of response.plans) {
      plans[plan.id] = plan;
    }
    const outgoing = [...state.outgoing];
    for (const message of appended) {
      const index = message.role === 'user' ? outgoing.findIndex(item => item.text === message.text.trim()) : -1;
      if (index !== -1) {
        outgoing.splice(index, 1);
      }
    }
    this.state.next({
      ...state,
      messages: [...state.messages, ...appended],
      outgoing,
      lastSeq: Math.max(state.lastSeq, ...appended.map(message => message.seq)),
      plans,
      refs: {...state.refs, ...response.refs},
      activeRun: response.activeRun,
      observedRunId: response.activeRun?.id ?? state.observedRunId,
      startPollsLeft: this.startPollsLeft(state, response.activeRun, outgoing),
      error: state.sendFailed ? state.error : null,
    });
  }

  private startPollsLeft(state: StoreState, activeRun: AssistantRun | null, outgoing: AssistantOutgoingMessage[]): number {
    if (activeRun !== null) {
      return 0;
    }
    // the run ended before it read a message on its way: that one starts a run of its own
    return state.activeRun !== null && outgoing.some(message => message.queued) ? START_POLL_LIMIT : Math.max(0, state.startPollsLeft - 1);
  }

  private startRunRequest(): void {
    this.state.next({...this.state.getValue(), runPending: true, startPollsLeft: START_POLL_LIMIT, error: null, sendFailed: false});
  }

  private finishRunRequest(runId: number, type: AssistantRun['type']): void {
    const state = this.state.getValue();
    if (state.observedRunId !== null && state.observedRunId >= runId) {
      this.state.next({...state, runPending: false});
      return;
    }
    this.markRunning(runId, type);
  }

  private cancelRunRequest(): void {
    const state = this.state.getValue();
    this.state.next({...state, runPending: false, startPollsLeft: 0});
  }

  private markRunning(runId: number, type: AssistantRun['type']): void {
    const state = this.state.getValue();
    const run: AssistantRun = {
      id: runId, type, status: 'running', steps: 0, error: null, startedAt: Date.now() / 1000, stopRequested: false, readSeq: state.lastSeq,
    };
    this.state.next({...state, activeRun: run, runPending: false, startPollsLeft: 0});
  }

  private markStopping(): void {
    const state = this.state.getValue();
    if (state.activeRun !== null) {
      this.state.next({...state, activeRun: {...state.activeRun, stopRequested: true}});
    }
  }

  private fail(error: unknown): void {
    const message = error instanceof HttpErrorResponse
      ? (error.error as {errorMessage?: string} | null)?.errorMessage ?? error.message
      : String(error);
    this.state.next({...this.state.getValue(), error: message});
  }

  private emptyState(conversationId: number | null): StoreState {
    return {
      conversationId,
      messages: [],
      outgoing: [],
      plans: {},
      refs: {},
      activeRun: null,
      error: null,
      lastSeq: 0,
      runPending: false,
      observedRunId: null,
      startPollsLeft: 0,
      sendFailed: false,
    };
  }
}
