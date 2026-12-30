import readline from "node:readline";

function readLineFromPipedStdin(): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const input = process.stdin;
    let buffer = "";
    let settled = false;

    const cleanup = (): void => {
      input.off("data", onData);
      input.off("end", onEnd);
      input.off("error", onError);
    };
    const finish = (value: string): void => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(value);
    };
    const onData = (chunk: Buffer | string): void => {
      buffer += typeof chunk === "string" ? chunk : chunk.toString("utf8");
      const newlineIndex = buffer.search(/\r?\n/);
      if (newlineIndex >= 0) {
        finish(buffer.slice(0, newlineIndex));
      }
    };
    const onEnd = (): void => {
      finish(buffer);
    };
    const onError = (error: Error): void => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    };

    input.on("data", onData);
    input.on("end", onEnd);
    input.on("error", onError);
  });
}

/**
 * 从终端隐藏读取一行输入（不回显）。提示语写到 stderr，
 * 这样 `--check-password --json` 的 stdout 仍然是纯 JSON。
 * 非 TTY 时从 stdin 读取第一行，支持 `Get-Content pwd.txt | exposure-radar ... --check-password` 一类用法。
 */
export async function readPasswordHidden(promptText: string): Promise<string> {
  const input = process.stdin;
  const output = process.stderr;

  if (!input.isTTY) {
    output.write(promptText);
    return readLineFromPipedStdin();
  }

  output.write(promptText);
  return new Promise<string>((resolve, reject) => {
    const rl = readline.createInterface({ input, output, terminal: true });
    // 终端模式下 readline 会把输入回写到 output；这里静默掉回显，只保留用户的隐藏输入。
    const writable = rl as unknown as { _writeToOutput: (text: string) => void };
    writable._writeToOutput = () => {};

    let settled = false;
    const finish = (callback: () => void): void => {
      if (settled) return;
      settled = true;
      rl.close();
      callback();
    };

    rl.once("SIGINT", () => {
      output.write("\n");
      finish(() => reject(new Error("已取消密码输入。")));
    });
    rl.once("close", () => {
      if (!settled) {
        settled = true;
        output.write("\n");
        reject(new Error("密码输入已中止。"));
      }
    });
    rl.question("", (answer) => {
      output.write("\n");
      finish(() => resolve(answer));
    });
  });
}
