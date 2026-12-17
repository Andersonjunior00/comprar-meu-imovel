// netlify/functions/submit-lead.mjs
// Recebe as respostas do formulário, confere o token do reCAPTCHA v2 com o
// Google e só então repassa as respostas para o Google Forms do Anderson.
// A chave secreta do reCAPTCHA fica na variável de ambiente
// RECAPTCHA_SECRET_KEY do site (nunca no código nem na página pública).

const FORM_URL =
  "https://docs.google.com/forms/d/e/1FAIpQLSdOQwzopwMF-Cb03JEmfIChpEpImiefo3ApcQlGCIiVSapbPg/formResponse";

const ENTRY = {
  nome: "entry.1220430644",
  nascimento: "entry.1491649322",
  email: "entry.442604726",
};

const json = (obj, status) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json" },
  });

export default async (req) => {
  if (req.method !== "POST") {
    return json({ ok: false, error: "method" }, 405);
  }

  let data;
  try {
    data = await req.json();
  } catch {
    return json({ ok: false, error: "bad_json" }, 400);
  }

  const token = (data.captchaToken || "").toString();
  const secret = Netlify.env.get("RECAPTCHA_SECRET_KEY");
  if (!secret) {
    return json({ ok: false, error: "server_config" }, 500);
  }

  // 1) Confere o token do reCAPTCHA com o Google
  let verify;
  try {
    const res = await fetch("https://www.google.com/recaptcha/api/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret, response: token }),
    });
    verify = await res.json();
  } catch {
    return json({ ok: false, error: "verify_failed" }, 502);
  }
  if (!verify.success) {
    return json({ ok: false, error: "captcha" }, 400);
  }

  // 2) Repassa as respostas para o Google Forms
  const body = new URLSearchParams();
  body.append(ENTRY.nome, (data.nome || "").toString().slice(0, 200));
  body.append(ENTRY.nascimento, (data.nascimento || "").toString().slice(0, 20));
  body.append(ENTRY.email, (data.email || "").toString().slice(0, 200));

  try {
    await fetch(FORM_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });
  } catch {
    return json({ ok: false, error: "form_failed" }, 502);
  }

  return json({ ok: true }, 200);
};
