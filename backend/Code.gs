/**
 * Private ticket inbox for the Zanyar Abbasi website.
 * Deploy this project as a Web App: execute as the owner, access for anyone.
 * Set Script Property TICKET_RECIPIENT to the private recipient email first.
 * Do not put the recipient email in the public website repository.
 */
function doPost(e) {
  const p = (e && e.parameter) ? e.parameter : {};
  const nonce = String(p.nonce || '').replace(/[^a-f0-9]/gi, '').slice(0, 64);
  const reply = (type, ticketId, message) => {
    const payload = JSON.stringify({ type: type, ticketId: ticketId || '', message: message || '', nonce: nonce });
    return HtmlService.createHtmlOutput(
      '<!doctype html><html><body><script>window.top.postMessage(' + payload + ', "*");</script>Request processed.</body></html>'
    ).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  };

  // Quietly discard automated form fills.
  if (String(p.website || '').trim()) return reply('ticket-success', 'Received', '');

  const recipient = PropertiesService.getScriptProperties().getProperty('TICKET_RECIPIENT');
  if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
    return reply('ticket-error', '', 'The ticket inbox is not configured yet.');
  }

  const name = clean_(p.name, 80);
  const email = clean_(p.email, 120);
  const phone = clean_(p.phone, 35);
  const category = clean_(p.category, 80);
  const message = clean_(p.message, 2500);
  if (!nonce || name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !category || message.length < 5) {
    return reply('ticket-error', '', 'Please check the required fields and try again.');
  }

  const cache = CacheService.getScriptCache();
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, email)
    .map(b => ('0' + (b & 255).toString(16)).slice(-2)).join('');
  const key = 'ticket_' + digest;
  if (cache.get(key)) return reply('ticket-error', '', 'Please wait a minute before sending another ticket.');
  
  const ticketId = 'ZA-' + Utilities.formatDate(new Date(), 'Etc/UTC', 'yyyyMMdd-HHmmss') +
    '-' + Math.floor(1000 + Math.random() * 9000);
  const subject = 'Website ticket ' + ticketId + ' — ' + category;
  const body = [
    'A new private website ticket was submitted.',
    '',
    'Ticket: ' + ticketId,
    'Name: ' + name,
    'Email: ' + email,
    'Phone: ' + (phone || 'Not provided'),
    'Topic: ' + category,
    '',
    'Message:',
    message,
    '',
    'Reply directly to the customer at the email address above.'
  ].join('\n');

  try {
    MailApp.sendEmail({ to: recipient, subject: subject, body: body, name: 'Zanyar Abbasi Website' });
    cache.put(key, '1', 60);
    return reply('ticket-success', ticketId, '');
  } catch (err) {
    return reply('ticket-error', '', 'The ticket could not be delivered. Please try again later.');
  }
}

function clean_(value, maxLength) {
  return String(value || '').replace(/[\\u0000-\\u001f\\u007f]/g, ' ').trim().slice(0, maxLength);
}
