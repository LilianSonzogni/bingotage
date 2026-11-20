// The entry point of the server (npm start, the image, the browser tests): it starts it with the
// settings of the environment and stops it on SIGTERM.
import { optionsFromEnv, startServer } from "./main.ts";

const options = optionsFromEnv();
const running = await startServer(options);
console.log(`http://${options.host}:${running.port}/`);

process.on("SIGTERM", () => {
  void running.close();
});
