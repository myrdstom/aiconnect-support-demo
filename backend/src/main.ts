// Starts the backend. Hosting services such as Railway choose the port through PORT.

import { createApp } from './http/app.ts';

const DEFAULT_PORT = 3001;
const port = Number(process.env.PORT ?? DEFAULT_PORT);

const server = createApp().listen(port, (error) => {
  if (error) {
    throw error;
  }
  console.log(`Backend listening on port ${port}`);
});

// Lets requests in progress finish when the host replaces this process with a new version.
process.on('SIGTERM', () => server.close());
