const tls = require("node:tls");

const socket = tls.connect({ host: "api.openai.com", port: 443, servername: "api.openai.com", rejectUnauthorized: false }, () => {
  const cert = socket.getPeerCertificate(true);
  console.log(JSON.stringify({
    authorized: socket.authorized,
    authorizationError: socket.authorizationError,
    subject: cert.subject,
    issuer: cert.issuer,
    validFrom: cert.valid_from,
    validTo: cert.valid_to,
    issuerCertificate: cert.issuerCertificate && {
      subject: cert.issuerCertificate.subject,
      issuer: cert.issuerCertificate.issuer
    }
  }, null, 2));
  socket.end();
});

socket.on("error", (error) => {
  console.error(JSON.stringify({ code: error.code, message: error.message }));
  process.exitCode = 1;
});
socket.setTimeout(15000, () => socket.destroy(new Error("TLS connection timed out")));
