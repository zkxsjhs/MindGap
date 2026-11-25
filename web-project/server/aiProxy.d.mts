import type { IncomingMessage, ServerResponse } from 'node:http'

export function proxyTarget(value: unknown): string
export function createAiProxy(): (
  req: IncomingMessage,
  res: ServerResponse,
  next?: () => void,
) => Promise<void>
