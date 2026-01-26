const { onRequest } = require("firebase-functions/v2/https");
const { createServer } = require("./dist/firebase.function");

exports.api = onRequest({ region: "us-central1" }, async (req, res) => {
  const server = await createServer();
  return server(req, res);
});
