import { parseArgs, fail } from '../util.js';

const CODES = {
  100: ['Continue', 'Client should continue with the request body.'],
  101: ['Switching Protocols', 'Server agrees to switch protocols (e.g. WebSocket).'],
  102: ['Processing', 'WebDAV: server is processing the request.'],
  103: ['Early Hints', 'Preload hints sent before the final response.'],
  200: ['OK', 'Request succeeded.'],
  201: ['Created', 'New resource created; see Location header.'],
  202: ['Accepted', 'Request accepted for async processing.'],
  203: ['Non-Authoritative Information', 'Response came from a transforming proxy.'],
  204: ['No Content', 'Success with an empty body.'],
  206: ['Partial Content', 'Range request succeeded.'],
  207: ['Multi-Status', 'WebDAV: multiple statuses in body.'],
  301: ['Moved Permanently', 'Resource moved; update links and bookmarks.'],
  302: ['Found', 'Temporary redirect (traditionally after POST).'],
  303: ['See Other', 'Redirect with GET after POST.'],
  304: ['Not Modified', 'Cached copy is still fresh.'],
  307: ['Temporary Redirect', 'Redirect preserving HTTP method.'],
  308: ['Permanent Redirect', 'Permanent redirect preserving method.'],
  400: ['Bad Request', 'Malformed syntax or invalid request parameters.'],
  401: ['Unauthorized', 'Authentication required or invalid; include WWW-Authenticate.'],
  402: ['Payment Required', 'Reserved for payment-related failures.'],
  403: ['Forbidden', 'Authenticated but not allowed.'],
  404: ['Not Found', 'No matching resource.'],
  405: ['Method Not Allowed', 'Path exists, but method is not supported.'],
  406: ['Not Acceptable', 'Cannot produce a response matching Accept headers.'],
  407: ['Proxy Authentication Required', 'Authenticate with the proxy first.'],
  408: ['Request Timeout', 'Client took too long to send the request.'],
  409: ['Conflict', 'Request conflicts with current resource state.'],
  410: ['Gone', 'Resource permanently removed.'],
  411: ['Length Required', 'Content-Length header is required.'],
  412: ['Precondition Failed', 'A conditional header failed.'],
  413: ['Payload Too Large', 'Request body exceeds limits.'],
  414: ['URI Too Long', 'Request target is too long.'],
  415: ['Unsupported Media Type', 'Payload format is not supported.'],
  416: ['Range Not Satisfiable', 'Requested byte range cannot be served.'],
  417: ['Expectation Failed', 'Expect header cannot be met.'],
  418: ['I\'m a Teapot', 'April Fools joke from RFC 2324.'],
  422: ['Unprocessable Content', 'Semantically invalid input (common in APIs).'],
  425: ['Too Early', 'TLS early data should be retried.'],
  426: ['Upgrade Required', 'Client should upgrade protocol.'],
  428: ['Precondition Required', 'Conditional request required (lost updates).'],
  429: ['Too Many Requests', 'Rate limit exceeded; check Retry-After.'],
  431: ['Request Header Fields Too Large', 'Headers exceed server limits.'],
  451: ['Unavailable For Legal Reasons', 'Blocked for legal reasons.'],
  500: ['Internal Server Error', 'Unexpected server error.'],
  501: ['Not Implemented', 'Server does not support the method.'],
  502: ['Bad Gateway', 'Invalid response from upstream.'],
  503: ['Service Unavailable', 'Server overloaded or down for maintenance.'],
  504: ['Gateway Timeout', 'Upstream did not respond in time.'],
  505: ['HTTP Version Not Supported', 'Protocol version is unsupported.'],
  507: ['Insufficient Storage', 'WebDAV: server is out of space.'],
  508: ['Loop Detected', 'WebDAV: infinite loop while resolving.'],
  510: ['Not Extended', 'Further extensions to the request are required.'],
  511: ['Network Authentication Required', 'Captive portal login needed.'],
};

export function lookupStatus(code) {
  const n = Number(code);
  if (!Number.isInteger(n) || n < 100 || n > 599) fail(`Invalid HTTP status code: ${code}`);
  const found = CODES[n];
  if (found) return { code: n, title: found[0], description: found[1] };
  const cls = { 1: 'Informational', 2: 'Success', 3: 'Redirection', 4: 'Client Error', 5: 'Server Error' }[Math.floor(n / 100)];
  return { code: n, title: 'Unknown', description: `${cls} status code (unregistered)` };
}

export function help() {
  return `httpstatus — explain an HTTP status code

Usage:
  httpstatus <code> [--json]
  httpstatus --list
`;
}

export async function main(argv) {
  if (!argv.length || argv.includes('--help') || argv[0] === '-h' || argv[0] === 'help') {
    console.log(help());
    return;
  }
  const args = parseArgs(argv);
  if (args.list) {
    for (const code of Object.keys(CODES).sort()) console.log(`${code} ${CODES[code][0]}`);
    return;
  }
  const code = args._[0];
  if (!code) fail('Missing status code');
  const info = lookupStatus(code);
  if (args.json) console.log(JSON.stringify(info, null, 2));
  else console.log(`${info.code} ${info.title}\n${info.description}`);
}
