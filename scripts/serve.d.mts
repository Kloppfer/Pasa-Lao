import type { Server } from 'node:http';
export const BASE_PATH: string;
export function startServer(port?: number, dir?: string): Promise<{ server: Server; url: string }>;
