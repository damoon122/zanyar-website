function doPost(e) {
  const p = (e && e.parameter) || {};
  const recipient = PropertiesService.getScriptProperties().getProperty("TICKET_RECIPIENT");
  const nonce = String(p.nonce || "").replace(/[^a-f0-9]/gi, "").slice(0, 64);

  function respond(data) {
    const payload = JSON.stringify({ ...data, nonce }).replace(/</g, "\\u003c");
    return HtmlService.createHtmlOutput(
      "<!doctype html><script>window.top.postMessage(" + payload + ", '*');</script>"
    ).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }

  if (!recipient) {
    return respond({ type: "ticket-error", message: "Inbox not configured." });
  }

  // Silently discard automated submissions caught by the hidden field.
  if (p.website) {
    return respond({ type: "ticket-success", ticketId: "Received" });
  }

  const clean = (value, max) =>
    String(value || "").replace(/[\\u0000-\\u001f\\u007f]/g, " ").trim().slice(0, max);

  const name = clean(p.name, 80);
  const email = clean(p.email, 120);
  const phone = clean(p.phone, 35);
  const category = clean(p.category, 80);
  const message = clean(p.message, 2500);

  if (!nonce || !name || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email) ||
      !category || message.length < 5) {
    return respond({ type: "ticket-error", message: "Please check the form and try again." });
  }

  const cache = CacheService.getScriptCache();
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, email)
    .map(b => ("0" + (b & 255).toString(16)).slice(-2)).join("");
  const emailKey = "ticket_" + digest;

  if (cache.get(emailKey)) {
    return respond({ type: "ticket-error", message: "Please wait a minute before sending another ticket." });
  }

  const ticketId = "ZA-" + Utilities.getUuid().slice(0, 8).toUpperCase();

  try {
    MailApp.sendEmail({
      to: recipient,
      replyTo: email,
      subject: "New website ticket: " + ticketId,
      body:
        "Ticket: " + ticketId +
        "\\nName: " + name +
        "\\nEmail: " + email +
        "\\nPhone: " + (phone || "Not provided") +
        "\\nTopic: " + category +
        "\\n\\nMessage:\\n" + message
    });

    cache.put(emailKey, "1", 60);
    return respond({ type: "ticket-success", ticketId: ticketId });
  } catch (error) {
    return respond({ type: "ticket-error", message: "Delivery failed. Please try again later." });
  }
}