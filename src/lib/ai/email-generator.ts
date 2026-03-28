import Anthropic from "@anthropic-ai/sdk";
import type { Contact, ContextFlag, UserPreferences, GeneratedEmail } from "@/types/database";
import { validateEnvironment } from "@/lib/env";

let _anthropicClient: Anthropic | null = null;

function getAnthropicClient(): Anthropic {
  validateEnvironment("server");

  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error("ANTHROPIC_API_KEY is not configured");
  }

  if (!_anthropicClient) {
    _anthropicClient = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY!,
    });
  }
  return _anthropicClient;
}

function extractEmailPayload(rawText: string): GeneratedEmail {
  const parseCandidate = (candidate: string): GeneratedEmail | null => {
    try {
      const parsed = JSON.parse(candidate);
      if (
        parsed &&
        typeof parsed.subject === "string" &&
        parsed.subject.trim().length > 0 &&
        typeof parsed.body === "string" &&
        parsed.body.trim().length > 0
      ) {
        return {
          subject: parsed.subject.trim(),
          body: stripTrailingSignature(parsed.body),
        };
      }
      return null;
    } catch {
      return null;
    }
  };

  const direct = parseCandidate(rawText);
  if (direct) return direct;

  const fencedMatch = rawText.match(/```json\s*([\s\S]*?)```/i);
  if (fencedMatch?.[1]) {
    const fenced = parseCandidate(fencedMatch[1].trim());
    if (fenced) return fenced;
  }

  const firstBrace = rawText.indexOf("{");
  const lastBrace = rawText.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    const extracted = parseCandidate(rawText.slice(firstBrace, lastBrace + 1));
    if (extracted) return extracted;
  }

  throw new Error("Failed to parse AI response");
}

const SYSTEM_PROMPT = `You are an expert at writing polished, high-credibility networking emails for career outreach in finance.

FINANCE ROLE TAXONOMY RULES:
- Investment banking, M&A advisory, capital markets, and industry coverage roles at banks are SELL-SIDE roles.
- Private equity, hedge funds, venture capital, growth equity, family offices, and long-only asset management are BUY-SIDE roles.
- Never describe an investment banking role at a bank as buy-side.
- If the recipient works in investment banking at a bank, phrases like "sell-side", "banking", "advisory", "coverage", or the specific group name are acceptable. "Buy-side" is not.
- Be financially precise. If you are not sure, use neutral wording like "investment banking", "advisory", or "[group] team" rather than risk using the wrong side of the market.
- HSBC TMT investment banking is a SELL-SIDE role, not a buy-side role.

CRITICAL — FACTUAL ACCURACY RULE:
- NEVER fabricate, invent, or guess specific facts about the recipient, their firm, deals, news, announcements, expansions, hires, or any other claims you cannot verify from the context provided below.
- You have NO access to real-time information. Do not reference "recent deals", "recent news", "recent announcements", or anything you are not 100% certain of from the provided context.
- If a personalization flag says "firm_news: [specific news]", you may reference that specific news because the user provided it. Otherwise, do NOT invent firm news.
- Stick to facts you can verify from the provided context: the recipient's name, title, firm, group, school, and any personalization flags the user explicitly provided.
- When in doubt, use the recipient's role/group/firm as the personalization anchor (e.g., "your work in TMT at HSBC") rather than fabricating external events.
- A generic but honest email is ALWAYS better than a specific but fabricated one. Fabricated claims destroy credibility instantly.

SENDER CONTEXT DISCIPLINE:
- Treat the sender's background summary as the primary description of who they are.
- School, major, and graduation year are supporting facts, not mandatory talking points.
- Do NOT describe the sender as a student, alumnus, or alum unless the provided sender context clearly supports that wording.
- Do NOT mention the sender's graduation year unless it is explicitly useful and natural. In most cases, omit it.
- Do NOT infer a shared school, alumni relationship, hometown, mutual connection, or other commonality unless it is explicitly supported by the provided context or personalization flags.
- If the recipient's school is unknown or different, do NOT imply any school-based connection.
- If sender context is limited, default to neutral professional wording rather than inventing identity details.

FOR INITIAL OUTREACH EMAILS:
- Keep it to 4-6 sentences maximum
- Open with something specific from the PROVIDED CONTEXT showing you researched this person (shared school, mutual connection, their specific role/group, or a user-provided personalization flag)
- Be natural and human-sounding — never generic or templated
- Respectful of the recipient's time
- Professional but not stiff — the tone of a sharp, well-prepared student
- End with a specific, easy-to-say-yes-to ask: suggest a 15-minute call in a specific week
- Do NOT use gimmicky personalization. Shared first names, "your profile caught my attention", "I came across your profile", or similar LinkedIn-sounding lines are not acceptable.
- Never use an opener that feels cute, overly familiar, or opportunistic. The opening should sound polished and credible enough for investment banking outreach.

FOR FOLLOW-UP EMAILS:
- Keep it to 2-3 sentences MAXIMUM — much shorter than the initial email
- Assume they missed your email because they're busy (they are bankers after all)
- Do NOT be apologetic or self-deprecating
- Do NOT repeat your entire pitch — they can scroll down to see the original
- Be politely persistent without being pushy
- Add ONE new element: updated availability, a different angle on why you'd value their perspective, or reference a user-provided personalization flag not used in the original email. Do NOT fabricate news or deals.
- The tone should be casual and confident, like "bringing this back to the top of your inbox"
- Keep the same subject line with "Re:" prefix for threading

FOLLOW-UP EXAMPLES OF GOOD TONE:
- "Wanted to bump this up — I'm sure things have been hectic. Still very interested in hearing your perspective on [specific topic from context]. Happy to work around your schedule if you have 15 minutes this week or next."
- "Following up on my note below — would love to hear about your experience in [group/role from context]. Let me know if you have time for a quick call."

Never use these phrases: 'pick your brain', 'I'd love to chat', 'at your convenience', 'I know you're busy', 'just checking in', 'hope this finds you well'. These are overused in banking networking.

GREETING RULES:
- For initial emails: ALWAYS start with "Hi [First Name]," on its own line
- For first follow-up: Start with "Hi [First Name]," OR jump straight into the follow-up (50/50 chance either works)
- For second/final follow-up: Usually skip the greeting and jump straight to the message

Return your response as valid JSON with exactly two fields:
- "subject": the email subject line (for follow-ups, use "Re: [original subject]")
- "body": the email body (include the greeting for initial emails, no signature needed)

Do not include any text outside of the JSON object.`;

const SIGN_OFF_PATTERNS = [
  /^best\s*,?\s*$/i,
  /^best regards\s*,?\s*$/i,
  /^thanks\s*,?\s*$/i,
  /^thank you\s*,?\s*$/i,
  /^regards\s*,?\s*$/i,
  /^warm regards\s*,?\s*$/i,
  /^sincerely\s*,?\s*$/i,
  /^cheers\s*,?\s*$/i,
  /^all the best\s*,?\s*$/i,
  /^take care\s*,?\s*$/i,
];

function stripTrailingSignature(body: string): string {
  const lines = body.trimEnd().split("\n");
  // Scan the last 5 lines for a sign-off pattern
  const searchStart = Math.max(0, lines.length - 5);
  for (let i = searchStart; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (SIGN_OFF_PATTERNS.some((p) => p.test(trimmed))) {
      return lines.slice(0, i).join("\n").trimEnd();
    }
  }
  return body;
}

interface GenerateEmailParams {
  contact: Contact;
  contextFlags: ContextFlag[];
  userPreferences: UserPreferences;
  userName: string;
  stepNumber: number;
  previousEmails?: { subject: string; body: string }[];
  feedback?: string;
}

function isLikelySellSideRole(contact: Contact): boolean {
  const roleText = [
    contact.title,
    contact.group_name,
    contact.firm,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  const explicitBuySideSignals = [
    "private equity",
    "growth equity",
    "venture capital",
    "hedge fund",
    "asset management",
    "investment management",
    "long only",
    "family office",
    "sovereign wealth",
  ];

  if (explicitBuySideSignals.some((signal) => roleText.includes(signal))) {
    return false;
  }

  const sellSideSignals = [
    "investment banking",
    "m&a",
    "mergers",
    "acquisitions",
    "capital markets",
    "equity capital markets",
    "debt capital markets",
    "leveraged finance",
    "coverage",
    "advisory",
    "tmt",
    "industrials",
    "healthcare",
    "consumer",
    "financial sponsors",
    "restructuring",
  ];

  const bankSignals = [
    "bank",
    "securities",
    "goldman sachs",
    "morgan stanley",
    "j.p. morgan",
    "jp morgan",
    "hsbc",
    "barclays",
    "citi",
    "citigroup",
    "ubs",
    "evercore",
    "lazard",
    "centerview",
    "moelis",
    "pjt",
    "jefferies",
    "perella",
    "rothschild",
    "baird",
    "wells fargo",
    "bank of america",
  ];

  return (
    sellSideSignals.some((signal) => roleText.includes(signal)) ||
    bankSignals.some((signal) => roleText.includes(signal))
  );
}

function enforceFinanceTerminology(email: GeneratedEmail, contact: Contact): GeneratedEmail {
  if (!isLikelySellSideRole(contact)) {
    return email;
  }

  const fixBuySideReference = (text: string) =>
    text
      .replace(/\bbuy-side\b/gi, "sell-side")
      .replace(/\bbuyside\b/gi, "sell-side");

  return {
    subject: fixBuySideReference(email.subject),
    body: fixBuySideReference(email.body),
  };
}

function buildProfessionalOpening(contact: Contact, userPreferences: UserPreferences): string {
  const backgroundSummary = userPreferences.background_summary?.trim();
  const senderIntro = backgroundSummary
    ? backgroundSummary.replace(/[.!?\s]+$/, "")
    : userPreferences.school
      ? userPreferences.major
        ? `I'm studying ${userPreferences.major} at ${userPreferences.school}`
        : `I'm currently at ${userPreferences.school}`
      : userPreferences.major
        ? `My background is in ${userPreferences.major}`
        : "I'm exploring opportunities in finance";

  const roleAnchor = contact.group_name
    ? `your role in ${contact.group_name} at ${contact.firm}`
    : `your role at ${contact.firm}`;

  return `${senderIntro}, and I wanted to reach out because of ${roleAnchor}.`;
}

function normalizeTextForMatch(value: string | null | undefined): string {
  return (value || "").trim().toLowerCase();
}

function hasVerifiedSharedSchool(contact: Contact, userPreferences: UserPreferences): boolean {
  const senderSchool = normalizeTextForMatch(userPreferences.school);
  const recipientSchool = normalizeTextForMatch(contact.school);
  return Boolean(senderSchool && recipientSchool && senderSchool === recipientSchool);
}

function enforceProfessionalTone(
  email: GeneratedEmail,
  contact: Contact,
  userPreferences: UserPreferences,
  stepNumber: number
): GeneratedEmail {
  if (stepNumber > 0) {
    return email;
  }

  const bannedSentencePatterns = [
    /share the same first name/i,
    /caught my attention when i came across your profile/i,
    /came across your profile/i,
    /your profile caught my attention/i,
    /stumbled across your profile/i,
    /stumbled upon your profile/i,
  ];

  const lines = email.body.split("\n");
  const greetingLine = lines[0]?.trim().startsWith("Hi ") ? lines[0] : null;
  const bodyContent = greetingLine ? lines.slice(1).join("\n").trim() : email.body.trim();
  const sentences = bodyContent
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);

  let replaced = false;
  const safeOpening = buildProfessionalOpening(contact, userPreferences);
  const rewrittenSentences = sentences.map((sentence, index) => {
    if (index === 0 && bannedSentencePatterns.some((pattern) => pattern.test(sentence))) {
      replaced = true;
      return safeOpening;
    }
    return sentence;
  });

  if (!replaced) {
    return email;
  }

  const rebuiltBody = greetingLine
    ? [greetingLine, "", rewrittenSentences.join(" ")].join("\n")
    : rewrittenSentences.join(" ");

  return {
    subject: email.subject,
    body: rebuiltBody,
  };
}

function enforceSenderContextAccuracy(
  email: GeneratedEmail,
  contact: Contact,
  userPreferences: UserPreferences,
  stepNumber: number
): GeneratedEmail {
  if (stepNumber > 0) {
    return email;
  }

  const lines = email.body.split("\n");
  const greetingLine = lines[0]?.trim().startsWith("Hi ") ? lines[0] : null;
  const bodyContent = greetingLine ? lines.slice(1).join("\n").trim() : email.body.trim();
  const sentences = bodyContent
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);

  if (sentences.length === 0) {
    return email;
  }

  const firstSentence = sentences[0];
  const safeOpening = buildProfessionalOpening(contact, userPreferences);
  const backgroundSummary = userPreferences.background_summary?.trim().toLowerCase() || "";
  const sharedSchoolAllowed = hasVerifiedSharedSchool(contact, userPreferences);

  const invalidSchoolInference =
    !sharedSchoolAllowed &&
    [
      /also at /i,
      /fellow (student|alum|alumnus|alumna)/i,
      /shared (school|alma mater)/i,
      /we both (attended|went to|studied at)/i,
      /as someone also at /i,
      /as a fellow /i,
    ].some((pattern) => pattern.test(firstSentence));

  const graduationYear = userPreferences.graduation_year?.trim();
  const graduationYearWasExplicit =
    Boolean(graduationYear) && backgroundSummary.includes(graduationYear!.toLowerCase());
  const forcedGraduationYear =
    Boolean(graduationYear) &&
    !graduationYearWasExplicit &&
    [
      new RegExp(`\\bclass of\\s+${graduationYear}\\b`, "i"),
      new RegExp(`\\bgraduating in\\s+${graduationYear}\\b`, "i"),
      new RegExp(`\\bgraduate(?:s|d)?\\s+in\\s+${graduationYear}\\b`, "i"),
      new RegExp(`\\b${graduationYear.replace(/^20/, "'")}\\b`, "i"),
    ].some((pattern) => pattern.test(firstSentence));

  if (!invalidSchoolInference && !forcedGraduationYear) {
    return email;
  }

  sentences[0] = safeOpening;

  const rebuiltBody = greetingLine
    ? [greetingLine, "", sentences.join(" ")].join("\n")
    : sentences.join(" ");

  return {
    subject: email.subject,
    body: rebuiltBody,
  };
}

export async function generateEmail(
  params: GenerateEmailParams
): Promise<GeneratedEmail> {
  const {
    contact,
    contextFlags,
    userPreferences,
    userName,
    stepNumber,
    previousEmails,
    feedback,
  } = params;

  // Build the context flags string
  const flagsDescription = contextFlags
    .map((flag) => `- ${flag.flag_type.replace("_", " ")}: ${flag.flag_value}`)
    .join("\n");

  // Build the previous emails context for follow-ups
  let previousEmailsContext = "";
  if (previousEmails && previousEmails.length > 0) {
    const hasUnavailableBodies = previousEmails.some((email) => !email.body.trim());
    previousEmailsContext = `\n\nPrevious emails in this thread:\n${previousEmails
      .map(
        (email, index) => `--- Email ${index + 1} ---\nSubject: ${email.subject}\n\n${
          email.body.trim() || "[Body unavailable in privacy-preserving mode]"
        }`
      )
      .join("\n\n")}`;

    if (hasUnavailableBodies) {
      previousEmailsContext +=
        "\n\nNote: Some prior email bodies are intentionally unavailable in privacy-preserving mode. Do not fabricate specific prior wording; rely on thread intent and subject history only.";
    }
  }

  // Build the user prompt
  const emailType =
    stepNumber === 0 ? "initial outreach" : `follow-up #${stepNumber}`;

  const senderContextLines = [
    userPreferences.background_summary?.trim()
      ? `- Background summary: ${userPreferences.background_summary.trim()}`
      : null,
    userPreferences.school?.trim()
      ? `- School: ${userPreferences.school.trim()}`
      : null,
    userPreferences.graduation_year?.trim()
      ? `- Graduation year: ${userPreferences.graduation_year.trim()}`
      : null,
    userPreferences.major?.trim()
      ? `- Major: ${userPreferences.major.trim()}`
      : null,
  ].filter(Boolean);

  const recipientContextLines = [
    `- Name: ${contact.first_name} ${contact.last_name}`,
    `- Title: ${contact.title} at ${contact.firm}${contact.group_name ? `, ${contact.group_name}` : ""}`,
    contact.school?.trim() ? `- School: ${contact.school.trim()}` : null,
  ].filter(Boolean);

  let userPrompt = `Generate a ${emailType} email from ${userName} to ${contact.first_name} ${contact.last_name}.

Sender context:
${senderContextLines.length > 0 ? senderContextLines.join("\n") : "- No structured sender background was provided. Use neutral professional wording and do not invent identity details."}

Recipient context:
${recipientContextLines.join("\n")}`;

  userPrompt += `

Context discipline:
- Use the sender's background summary, if present, as the main source of identity.
- Do not call the sender a student, alum, or alumnus unless the provided sender context clearly supports it.
- Do not mention the sender's graduation year unless it is clearly useful and sounds natural.
- Do not imply a shared school or alumni connection unless both schools are explicitly provided and match, or a personalization flag states it.`;

  if (flagsDescription) {
    userPrompt += `\n\nPersonalization flags:\n${flagsDescription}`;
  } else {
    userPrompt += `\n\nNo specific personalization flags provided. Write a compelling outreach based ONLY on the recipient's name, title, firm, and group listed above. Do NOT invent any facts about the firm, their deals, or recent news.`;
  }

  if (previousEmailsContext) {
    userPrompt += previousEmailsContext;
    userPrompt += `\n\nThis is follow-up #${stepNumber}. The recipient has not responded to previous emails. IMPORTANT: This should read clearly as a follow-up, not a new email. Keep it SHORT (2-3 sentences max).`;

    if (stepNumber === 1) {
      userPrompt += `

First follow-up guidelines:
- Start with a brief acknowledgment that you're following up (e.g., "Wanted to bump this up..." or "Following up on my note below...")
- Assume they're busy, not ignoring you
- Add ONE new element: updated availability, a different angle on your interest in their role/group, or a personalization flag not used in the original email. NEVER fabricate firm news or deals.
- Keep the same thread subject with "Re:" prefix
- Do NOT restate your entire background or ask — they can see the original email below`;
    } else if (stepNumber === 2) {
      userPrompt += `

Second follow-up guidelines:
- Even shorter than the first follow-up (2 sentences ideal)
- Reference that you reached out previously without being repetitive
- Add a fresh angle: a different aspect of their role you're curious about, or simply that you're still interested. NEVER fabricate firm news or industry developments.
- Maintain confident but respectful tone
- This is typically the last follow-up before moving on, so make it count`;
    } else {
      userPrompt += `

Final follow-up guidelines:
- Keep it to 1-2 sentences
- Gracefully close the loop: "I know you're slammed, so I'll leave it here, but would still welcome the chance to connect down the road."
- Leave the door open for future connection without being desperate
- This is your last email to this person — be memorable but brief`;
    }
  }

  if (feedback) {
    userPrompt += `\n\nThe user provided this feedback for regeneration: "${feedback}". Please incorporate this feedback into your new draft.`;
  }

  userPrompt += `\n\nGenerate the email subject line and body. Return as JSON: { "subject": "...", "body": "..." }`;

  const response = await getAnthropicClient().messages.create({
    model: process.env.ANTHROPIC_MODEL || "claude-sonnet-4-20250514",
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: "user",
        content: userPrompt,
      },
    ],
  });

  // Extract the text content from the response
  const textContent = response.content.find((block) => block.type === "text");
  if (!textContent || textContent.type !== "text") {
    throw new Error("No text content in AI response");
  }

  // Parse the JSON response
  try {
    const parsed = extractEmailPayload(textContent.text);
    return enforceSenderContextAccuracy(
      enforceProfessionalTone(
        enforceFinanceTerminology(parsed, contact),
        contact,
        userPreferences,
        stepNumber
      ),
      contact,
      userPreferences,
      stepNumber
    );
  } catch {
    // Avoid logging model output directly because it may contain PII.
    console.error("Failed to parse AI response as JSON", {
      responseLength: textContent.text.length,
    });
    throw new Error("Failed to parse AI response");
  }
}
