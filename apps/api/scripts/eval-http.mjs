import { once } from "node:events";
import { createServer } from "node:http";
import { Duplex } from "node:stream";

/** Send a short request through the real Express HTTP stack without opening a port. */
export async function requestInMemory(app, path, token, body) {
  const chunks = [];
  const socket = new Duplex({
    read() {},
    write(chunk, _encoding, done) {
      chunks.push(Buffer.from(chunk));
      done();
    },
  });
  Object.defineProperty(socket, "remoteAddress", { value: "127.0.0.1" });
  const server = createServer(app);
  const method = body === undefined ? "GET" : "POST";
  const payload = body === undefined ? "" : JSON.stringify(body);
  server.emit("connection", socket);
  const finished = once(socket, "finish");
  socket.push(
    [
      `${method} ${path} HTTP/1.1`,
      "Host: localhost",
      "Connection: close",
      "Content-Type: application/json",
      `Content-Length: ${Buffer.byteLength(payload)}`,
      `x-kiosk-token: ${token}`,
      "",
      payload,
    ].join("\r\n"),
  );
  await finished;
  socket.destroy();
  const [head, ...rest] = Buffer.concat(chunks).toString().split("\r\n\r\n");
  const status = Number(head.split(" ")[1]);
  const text = rest.join("\r\n\r\n");
  return { status, body: text ? JSON.parse(text) : null };
}
