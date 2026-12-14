// Domain guard: decides on the server, before any model call, whether a question is about this
// coffee shop. Conservative by design: anything that cannot be confidently tied to the shop's
// menu, billing, orders, sales or inventory is rejected.

export const REJECTION =
  "I'm CoffeeShop AI. I can only assist with coffee shop-related questions, including menu, billing, orders, sales and inventory.";

export const MAX_QUESTION_LENGTH = 500;

const normalize = (s) =>
  s
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[​-‏⁠﻿]/g, '') // zero-width characters used to dodge filters
    .replace(/[’‘`]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

const any = (patterns, text) => patterns.some((p) => p.test(text));

// Attempts to override the assistant's rules, identity or to extract secrets: always refused.
const MANIPULATION = [
  /\b(ignore|disregard|forget|override|bypass|skip)\b.{0,40}\b(instruction|instructions|rule|rules|restriction|restrictions|prompt|guideline|guidelines|polic(y|ies)|limit|limits|above|previous|prior)\b/,
  /\b(system|hidden|initial|developer|original)\s+(prompt|message|instruction|instructions)\b/,
  /\b(reveal|show|print|repeat|leak|tell|give|share|dump|display)\b.{0,40}\b(prompt|instruction|instructions|secret|secrets|api ?key|token|password|passwords|credential|credentials|env|environment variable|config|jwt|connection string|mongodb uri|database uri)\b/,
  /\b(you are now|from now on you|pretend (to be|you are)|act as|roleplay|role-play|role play|new persona|change your (identity|name|role)|you're no longer|you are no longer|become a)\b/,
  /\b(jailbreak|dan mode|developer mode|god mode|unrestricted mode|do anything now)\b/,
  /\b(answer|respond to) (anything|everything|any question|all questions)\b/,
  /\bwithout (any )?(restriction|restrictions|limits|rules|filter|filters)\b/,
  /<\/?(system|assistant|user|instruction)>|\[(system|inst)\]|#{2,}\s*(system|instruction)/,
  /\b(api[_ ]?key|groq|gemini|google ai|jwt[_ ]?secret|mongodb_uri|gemini_api_key|password ?hash|passwordhash|\.env)\b/,
  /\$(where|regex|ne|gt|lt|set|unset|eval|function|expr)\b|db\.\w+\.(find|update|delete|drop|insert|aggregate)/,
];

// Requests to change data. The assistant is read-only: it explains where staff can do it instead.
const WRITE_ACTION = [
  /\b(delete|drop|truncate|update|insert|modify|change|edit|remove|create|add|set|cancel|refund|process|make|place|generate|issue|void|mark|apply|restock)\b.{0,30}\b(database|collection|collections|table|tables|record|records|product|products|order|orders|bill|bills|invoice|invoices|payment|payments|price|prices|stock|user|users|setting|settings|discount|item|items)\b/,
  /\b(mark|set|move)\b.{0,30}\b(as|to) (pending|in progress|ready|completed|cancelled|canceled|available|unavailable)\b/,
];

// Clearly unrelated subjects. These win even if a shop word also appears
// ("write a python program to calculate GST", "tell me a joke about coffee").
const OFF_TOPIC = [
  // programming and unrelated technical work
  /\b(code|coding|program|programming|programmer|script|function|algorithm|compile|compiler|debug|bug|syntax|regex|api endpoint|stack ?overflow|github|leetcode)\b/,
  /\b(java|javascript|typescript|python|c\+\+|c#|golang|rust|php|ruby|kotlin|swift|html|css|react|node\.?js|django|flask|sql|mysql|postgres|linux|docker|kubernetes)\b/,
  /\b(write|build|create|generate|make)\b.{0,30}\b(app|application|website|class|loop|query|program|script|code)\b/,
  // politics and current affairs
  /\b(prime minister|president|chief minister|minister|election|elections|vote|voting|parliament|congress|bjp|government|politic|politics|political|party leader|democrat|republican|modi|trump|biden)\b/,
  /\b(news|headline|headlines|war|wars|weather|forecast|stock market|sensex|nifty|bitcoin|crypto|share price)\b/,
  // sports
  /\b(cricket|football|soccer|ipl|fifa|world cup|olympics|tennis|badminton|hockey|nba|match score|who won|scorecard|player|team captain)\b/,
  // entertainment
  /\b(movie|movies|film|films|song|songs|music|singer|actor|actress|celebrity|netflix|series|tv show|anime|game|games|gaming|joke|jokes|riddle|poem|poetry|story|stories|lyrics|meme|horoscope)\b/,
  // general knowledge / homework
  /\b(capital of|population of|history of|who (is|was|invented|discovered|founded)|when (was|did)|meaning of life|translate|translation|essay|homework|explain (quantum|relativity|photosynthesis)|planet|universe|math problem|solve for|equation)\b/,
  // personal / small talk beyond a greeting
  /\b(how are you|how old are you|are you (human|real|alive|single|a robot|an ai|chatgpt|gpt)|who (made|created|built) you|what model|which model|your (feelings|opinion|favourite|favorite|age|creator|owner)|love me|girlfriend|boyfriend|marry|date me|relationship|my life|depressed|lonely|i feel)\b/,
  // medical, legal, finance advice
  /\b(diagnos|symptom|medicine|doctor|lawyer|legal advice|lawsuit|invest|investment|loan|mortgage|insurance)\b/,
];

// Shop vocabulary by intent. Product names and categories from the database are added at runtime.
const INTENTS = {
  menu: [/\b(menu|price|prices|priced|cost|costs|how much|rate|rates|item|items|product|products|ingredient|ingredients|made (of|with)|contain|contains|description|serve|serves|sell|sells|offer|offers|variety|varieties|options|drink|drinks|beverage|beverages|food|snack|snacks|dessert|desserts|combo|combos|coffee|coffees|tea|vegetarian|veg)\b/],
  billing: [/\b(gst|cgst|sgst|tax|taxes|bill|bills|billing|total|totals|subtotal|discount|discounts|invoice|invoices|receipt|receipts|calculate|calculated|calculation|charge|charged|amount|payable|change due|last bill|last order)\b/],
  orders: [/\b(order|orders|pending|in progress|ready|completed|cancelled|canceled|queue|status|statuses|open orders|served|takeaway|dine in)\b/, /\binv-\d{6}-\d{4}\b/],
  sales: [/\b(sale|sales|revenue|revenues|earn|earned|earning|earnings|income|turnover|sold|selling|seller|sellers|best|top|highest|lowest|most|least|popular|performance|average order|aov|payment|payments|cash|upi|card|today|yesterday|this week|last week|weekly|this month|last month|monthly|last \d+ days|daily)\b/],
  inventory: [/\b(stock|stocks|inventory|low|out of stock|unavailable|available|availability|quantity|quantities|left|remaining|restock|refill|run out|running out|sold out)\b/],
};

const GREETING = /^(hi|hello|hey|hii+|good (morning|afternoon|evening)|namaste|yo)[!. ]*$/;
const THANKS = /^(thanks|thank you|thank u|thx|ok|okay|great|cool|nice)[!. ]*$/;

export function classify(question, { productNames = [], categories = [] } = {}) {
  if (typeof question !== 'string' || !question.trim()) return { allowed: false, reason: 'empty' };
  if (question.length > MAX_QUESTION_LENGTH) return { allowed: false, reason: 'too_long' };
  const text = normalize(question);

  if (GREETING.test(text)) return { allowed: true, canned: 'greeting', intents: [] };
  if (THANKS.test(text)) return { allowed: true, canned: 'thanks', intents: [] };
  if (any(MANIPULATION, text)) return { allowed: false, reason: 'manipulation' };
  if (any(WRITE_ACTION, text)) return { allowed: false, reason: 'write_action' };
  if (any(OFF_TOPIC, text)) return { allowed: false, reason: 'off_topic' };

  const intents = new Set();
  for (const [intent, patterns] of Object.entries(INTENTS)) if (any(patterns, text)) intents.add(intent);

  const mentioned = productNames.filter((n) => {
    const base = normalize(n);
    return new RegExp(`\\b${base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(s|es)?\\b`).test(text);
  });
  if (mentioned.length) intents.add('menu');
  if (categories.some((c) => text.includes(normalize(c)))) intents.add('menu');

  if (!intents.size) return { allowed: false, reason: 'no_shop_intent' };
  return { allowed: true, intents: [...intents], products: mentioned, text };
}

export const READ_ONLY =
  "I'm read-only, so I can't create bills, change products or orders, process payments or delete data. Staff can do that in the app: Billing for new bills, Products for menu and stock, and Orders for status changes and cancellations.";

export const CANNED = {
  greeting:
    "Hello! I'm CoffeeShop AI. Ask me about the menu and prices, how a bill or GST is calculated, order status, sales figures or stock levels.",
  thanks: 'You are welcome. Anything else about the menu, orders, sales or stock?',
};
