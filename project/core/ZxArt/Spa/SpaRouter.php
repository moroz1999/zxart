<?php

declare(strict_types=1);

namespace ZxArt\Spa;

final class SpaRouter
{
    /** @var string[] */
    private const array ROUTE_PATTERNS = [
        '#^/author/\d+/(aliases|pictures|music|prods)/add/?$#',
        '#^/group/\d+/prods/add/?$#',
        '#^/party/\d+/(pictures|music|prods)/add/?$#',
        '#^/prod/\d+/(releases|articles|pictures|music)/add/?$#',
        '#^/author/\d+(/[a-z0-9-]+)?/?$#',
        '#^/author-alias/\d+/[a-z0-9-]+/?$#',
        '#^/group/\d+(/[a-z0-9-]+)?/?$#',
        '#^/group-alias/\d+/[a-z0-9-]+/?$#',
        '#^/party/\d+(/[a-z0-9-]+)?/?$#',
        '#^/prod/\d+(/[a-z0-9-]+)?/?$#',
        '#^/release/\d+(/[a-z0-9-]+)?/?$#',
        '#^/picture/\d+(/[a-z0-9-]+)?/?$#',
        '#^/tune/\d+(/[a-z0-9-]+)?/?$#',
        '#^/press/\d+(/[a-z0-9-]+)?/?$#',
        '#^/profile(/edit)?/?$#',
        '#^/playlists/?$#',
        '#^/playlist/\d+/?$#',
        '#^/register/?$#',
        '#^/verify-email/?$#',
        '#^/approve-claim/?$#',
        '#^/password-reminder/?$#',
        '#^/search/?$#',
        '#^/$#',
        '#^/(prods|pictures|music)/?$#',
        '#^/prods/batch-upload/?$#',
        '#^/prods/tags/?$#',
        '#^/(pictures|music)/(search|tags)/?$#',
        // top pages carry their collection filter as an optional trailing segment
        '#^/(pictures|music)/top(/[a-z0-9-]+)?/?$#',
        '#^/(prods|pictures|music)/tags/\d+/?$#',
        '#^/(groups|authors)(/[a-zA-Z])?/add/?$#',
        '#^/(groups|authors|artists|musicians)(/[a-zA-Z])?/?$#',
        '#^/parties/\d+/add/?$#',
        '#^/parties(/\d+)?/?$#',
        '#^/stats(/[a-z0-9-]+)?/?$#',
        '#^/geo(?:/(?:city|country)/\d+)?/?$#',
        '#^/comments/?$#',
        '#^/feedback/?$#',
        '#^/about(/[a-z]+)?/?$#',
        '#^/file-search/?$#',
        // site management section; `/admin` belongs to the legacy Smarty panel.
        // Two segments deep: the section, then an item id or `add`.
        '#^/manage(/[a-z0-9-]+){0,2}/?$#',
    ];

    public function isSpaRequest(string $uri): bool
    {
        $path = parse_url($uri, PHP_URL_PATH);
        if (!is_string($path)) {
            return false;
        }

        foreach (self::ROUTE_PATTERNS as $pattern) {
            if (preg_match($pattern, $path) === 1) {
                return true;
            }
        }

        return false;
    }
}
