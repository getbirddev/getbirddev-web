/**
 * Cloudflare Worker for getbird.dev
 * - POST /api/waitlist: forwards qualifying Bird AI waitlist submissions to
 *   AgentMail (relay.ceo@agentmail.to) using runtime secret AGENTMAIL_API_KEY.
 * - All other requests: served from ./public via Static Assets binding.
 */

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/waitlist" && request.method === "POST") {
      return handleWaitlist(request, env);
    }

    return env.ASSETS.fetch(request);
  },
};

async function handleWaitlist(request, env) {
  try {
    const { email, workflow } = await request.json();
    if (!email || !workflow || workflow.length > 4000) {
      return json({ ok: false, error: "Invalid input" }, 400);
    }

    const apiKey = env.AGENTMAIL_API_KEY;
    const inbox = env.AGENTMAIL_INBOX || "relay.ceo@agentmail.to";
    if (!apiKey) {
      return json({ ok: false, error: "Server not configured" }, 500);
    }

    const res = await fetch(
      `https://api.agentmail.to/v0/inboxes/${encodeURIComponent(inbox)}/messages/send`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          to: [inbox],
          subject: `[WAITLIST] getbird.dev submission from ${email}`,
          text: `Waitlist submission from getbird.dev\n\nEmail: ${email}\n\nWorkflow:\n${workflow}\n`,
        }),
      }
    );

    if (!res.ok) {
      return json({ ok: false, error: "Upstream error" }, 502);
    }

    return json({ ok: true }, 200);
  } catch (_err) {
    return json({ ok: false, error: "Bad request" }, 400);
  }
}

function json(data, status) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
