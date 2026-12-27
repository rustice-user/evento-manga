// E-mail de confirmação via Brevo (API HTTP). Desligado enquanto BREVO_API_KEY/EMAIL_FROM não estiverem definidos.
const API_KEY = process.env.BREVO_API_KEY || '';
const FROM = process.env.EMAIL_FROM || '';
const FROM_NAME = process.env.EMAIL_FROM_NAME || 'Vineyard Church Barcelona';
const REPLY_TO = process.env.EMAIL_REPLY_TO || FROM;

export const emailEnabled = () => !!(API_KEY && FROM);

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MAPS = 'https://www.google.com/maps/search/?api=1&query=Carrer+del+Maresme+129+08019+Barcelona';

function html({ name, code, seats, status, url, es }) {
  const confirmed = status === 'confirmed';
  const L = (pt, sp) => (es ? sp : pt);
  const qr = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=${encodeURIComponent(url)}`;
  const intro = confirmed
    ? L('Sua inscrição está <b>confirmada</b>! Mostre o QR code abaixo (ou o código) na entrada.', '¡Tu inscripción está <b>confirmada</b>! Muestra el código QR de abajo (o el código) en la puerta.')
    : L('Você está na <b>lista de espera</b>. Se abrir vaga, avisamos — e seu ingresso passa a aparecer como confirmado.', 'Estás en la <b>lista de espera</b>. Si se libera una plaza, te avisaremos y tu entrada aparecerá como confirmada.');
  return `<!doctype html><html lang="${L('pt-BR', 'es')}"><body style="margin:0;background:#eef1f5;font-family:Arial,Helvetica,sans-serif;color:#0a1626">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef1f5;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:#0a1626;padding:22px 24px;border-bottom:5px solid #ffd21f">
  <div style="color:#a9b8cc;font-size:11px;letter-spacing:2px;text-transform:uppercase;font-weight:bold">Vineyard Church Barcelona</div>
  <div style="color:#ffffff;font-size:28px;font-weight:bold;margin-top:4px">LUCIANO <span style="color:#ffd21f">MANGA</span></div>
</td></tr>
<tr><td style="padding:24px">
  <p style="margin:0 0 12px;font-size:17px">${L('Olá', '¡Hola')}, <b>${esc(name.split(' ')[0])}</b>!</p>
  <p style="margin:0 0 18px;font-size:15px;line-height:1.5">${intro}</p>
  <table role="presentation" width="100%" style="background:#f6f1de;border-radius:12px"><tr><td style="padding:16px 18px;font-size:15px;line-height:1.7">
    <b>📅 ${L('Domingo, 3 de janeiro', 'Domingo, 3 de enero')}</b><br>🕔 ${L('17h às 19h', 'De 17:00 a 19:00 h')}<br>📍 <a href="${MAPS}" style="color:#0a1626">Vineyard Church Barcelona, Carrer del Maresme, 129</a><br>
    👥 ${seats} ${seats === 1 ? L('lugar', 'plaza') : L('lugares', 'plazas')} · ${esc(name)}
  </td></tr></table>
  ${confirmed ? `<p style="text-align:center;margin:22px 0 6px"><img src="${qr}" width="220" height="220" alt="${L('QR code do ingresso', 'Código QR de la entrada')}" style="display:inline-block"></p>` : ''}
  <p style="text-align:center;margin:6px 0 4px;font-size:12px;letter-spacing:2px;color:#3a4a5e;font-weight:bold">${L('CÓDIGO', 'CÓDIGO')}</p>
  <p style="text-align:center;margin:0 0 20px;font-family:Menlo,Consolas,monospace;font-size:28px;letter-spacing:6px;font-weight:bold">${esc(code)}</p>
  <p style="text-align:center;margin:0 0 18px"><a href="${url}" style="background:#ffd21f;color:#1a1400;text-decoration:none;font-weight:bold;padding:13px 22px;border-radius:10px;display:inline-block">${L('Ver meu ingresso', 'Ver mi entrada')}</a></p>
  <p style="margin:0;font-size:13px;color:#5a6a7e;line-height:1.5;text-align:center">${L('Não vai poder ir? Abra seu ingresso e cancele para liberar o lugar para outra pessoa.', '¿No puedes venir? Abre tu entrada y cancélala para liberar la plaza para otra persona.')}</p>
</td></tr>
<tr><td style="background:#0a1626;color:#ffffff;text-align:center;padding:14px;font-weight:bold;letter-spacing:3px;font-size:14px">${L('PALAVRA', 'PALABRA')} <span style="color:#ffd21f">•</span> ${L('COMUNHÃO', 'COMUNIÓN')}</td></tr>
</table></td></tr></table></body></html>`;
}

// Nunca lança: falha no e-mail não pode derrubar a inscrição.
// lang: 'es' -> e-mail em espanhol; qualquer outro valor -> português.
export async function sendTicketEmail({ email, name, code, seats, status, origin, lang }) {
  if (!emailEnabled() || !email) return false;
  const es = lang === 'es';
  const url = `${process.env.PUBLIC_URL || origin}/t/${code}${es ? '?lang=es' : ''}`;
  const subject = status === 'confirmed'
    ? (es ? `Tu entrada para Luciano Manga en Barcelona · ${code}` : `Sua entrada para Luciano Manga em Barcelona · ${code}`)
    : (es ? 'Lista de espera · Luciano Manga en Barcelona' : `Lista de espera · Luciano Manga em Barcelona`);
  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        sender: { name: FROM_NAME, email: FROM },
        replyTo: { email: REPLY_TO },
        to: [{ email, name }],
        subject,
        htmlContent: html({ name, code, seats, status, url, es }),
      }),
    });
    if (!res.ok) { console.error(`email ${code}: ${res.status} ${await res.text()}`); return false; }
    return true;
  } catch (e) {
    console.error(`email ${code}: ${e.message}`);
    return false;
  }
}
