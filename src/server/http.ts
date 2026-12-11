export const MAX_JSON_BODY_BYTES = 25 * 1000 * 1000;

class JsonBodyError extends Error {
  constructor(message: string, readonly status: 400 | 413) {
    super(message);
  }
}

async function readJsonBody<T>(request: Request, maxBytes: number): Promise<T> {
  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader !== null) {
    const contentLength = Number(contentLengthHeader);
    if (!Number.isSafeInteger(contentLength) || contentLength < 0) {
      throw new JsonBodyError('Invalid Content-Length.', 400);
    }
    if (contentLength > maxBytes) {
      throw new JsonBodyError('Request body too large.', 413);
    }
  }

  const reader = request.body?.getReader();
  if (!reader) {
    throw new JsonBodyError('Invalid JSON body.', 400);
  }

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel();
        throw new JsonBodyError('Request body too large.', 413);
      }
      chunks.push(value);
    }
  } catch (error) {
    if (error instanceof JsonBodyError) throw error;
    throw new JsonBodyError('Invalid JSON body.', 400);
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)) as T;
  } catch {
    throw new JsonBodyError('Invalid JSON body.', 400);
  }
}

export async function withJsonBody<T>(
  request: Request,
  handler: (body: T) => Response | Promise<Response>,
  maxBytes = MAX_JSON_BODY_BYTES
): Promise<Response> {
  try {
    return await handler(await readJsonBody<T>(request, maxBytes));
  } catch (error) {
    if (error instanceof JsonBodyError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}