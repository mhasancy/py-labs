// Both fixture servers bind exclusively to IPv4 loopback.
function port(value, fallback) {
  const number = Number(value ?? fallback);
  if (!Number.isInteger(number) || number < 1 || number > 65535) throw new Error("Invalid fixture port");
  return number;
}

export const appPort = port(process.env.RUNNER_TEST_APP_PORT, 3000);
export const runnerPort = port(process.env.RUNNER_TEST_RUNNER_PORT, 8788);
if (appPort === runnerPort) throw new Error("The app and runner fixtures need distinct origins");
export const appOrigin = `http://127.0.0.1:${appPort}`;
export const runnerOrigin = `http://127.0.0.1:${runnerPort}`;
