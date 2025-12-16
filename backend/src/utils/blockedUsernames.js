/**
 * List of blocked usernames that cannot be used for registration
 * Includes: vulgar words, racist terms, administrative terms, slang, swear words, etc.
 */

const blockedUsernames = new Set([
  // Administrative/System terms
  'admin', 'administrator', 'root', 'system', 'sysadmin', 'moderator', 'mod', 'support',
  'help', 'info', 'contact', 'noreply', 'no-reply', 'postmaster', 'webmaster', 'hostmaster',
  'abuse', 'security', 'privacy', 'legal', 'terms', 'policy', 'api', 'www', 'mail', 'email',
  'server', 'service', 'services', 'dashboard', 'app', 'application', 'null', 'undefined',
  'true', 'false', 'test', 'testing', 'demo', 'example', 'sample', 'guest', 'anonymous',
  'public', 'private', 'internal', 'external', 'local', 'localhost', '127.0.0.1', '0.0.0.0',
  
  // Vulgar/Swear words (common ones)
  'fuck', 'fucking', 'fucked', 'fucker', 'fuckers', 'fuckin', 'fuckoff', 'fuckyou',
  'shit', 'shitting', 'shitted', 'shitter', 'shitty', 'bullshit', 'horseshit',
  'ass', 'asses', 'asshole', 'assholes', 'badass', 'smartass', 'dumbass', 'kickass',
  'bitch', 'bitches', 'bitching', 'bitchy', 'sonofabitch',
  'damn', 'damned', 'dammit', 'goddamn', 'goddamned',
  'hell', 'hells', 'hellish',
  'crap', 'crappy', 'craps',
  'piss', 'pissing', 'pissed', 'pisser', 'pissy',
  'dick', 'dicks', 'dickhead', 'dickheads',
  'cock', 'cocks', 'cocksucker', 'cocksuckers',
  'pussy', 'pussies', 'pussys',
  'cunt', 'cunts', 'cunty',
  'bastard', 'bastards', 'bastardy',
  'whore', 'whores', 'whoring',
  'slut', 'sluts', 'slutty', 'slutting',
  'tits', 'titties', 'boobs', 'boobies',
  'nude', 'nudes', 'naked', 'sex', 'sexy', 'sexual',
  
  // Racist/Hate speech terms
  'nigger', 'nigga', 'niggas', 'niggers', 'nigg', 'nig', 'niggah',
  'kike', 'kikes', 'kyke', 'kykes',
  'spic', 'spics', 'spick', 'spicks',
  'chink', 'chinks', 'chinky',
  'gook', 'gooks',
  'wetback', 'wetbacks',
  'towelhead', 'towelheads',
  'sandnigger', 'sandniggers',
  'raghead', 'ragheads',
  'cracker', 'crackers',
  'honky', 'honkies', 'honkie',
  'redneck', 'rednecks',
  'whitey', 'whiteys',
  
  // Offensive slurs and derogatory terms
  'retard', 'retarded', 'retards', 'retardation',
  'fag', 'fags', 'faggot', 'faggots', 'faggy',
  'dyke', 'dykes', 'dike', 'dikes',
  'tranny', 'trannies', 'transexual', 'transsexual',
  'homo', 'homos', 'homosexual',
  'lesbo', 'lesbos', 'lesbian',
  'queer', 'queers', 'queery',
  'gaylord', 'gaylords',
  'cripple', 'cripples', 'crippled',
  'midget', 'midgets',
  'retard', 'retards', 'retarded',
  
  // Violent/Threatening terms
  'kill', 'killer', 'killing', 'killed', 'kills',
  'murder', 'murderer', 'murdering', 'murdered', 'murders',
  'death', 'dead', 'die', 'dies', 'dying',
  'suicide', 'suicidal', 'killmyself', 'killme',
  'bomb', 'bombs', 'bombing', 'bomber', 'bombed',
  'terrorist', 'terrorists', 'terrorism',
  'shoot', 'shooting', 'shooter', 'shot', 'shots',
  'gun', 'guns', 'gunman', 'gunmen',
  'rape', 'raping', 'rapist', 'rapists', 'raped',
  'torture', 'torturing', 'torturer', 'tortured',
  
  // Drug-related terms
  'cocaine', 'coke', 'crack', 'heroin', 'meth', 'methamphetamine',
  'marijuana', 'weed', 'pot', 'hash', 'dope', 'drugs', 'drug',
  'addict', 'addiction', 'addicted',
  
  // Scam/Fraud terms
  'scam', 'scams', 'scammer', 'scammers', 'scamming',
  'fraud', 'frauds', 'fraudster', 'fraudsters',
  'phishing', 'phisher', 'phishers',
  'spam', 'spammer', 'spammers', 'spamming',
  'hack', 'hacker', 'hackers', 'hacking', 'hacked',
  'steal', 'stealing', 'stealer', 'stolen',
  'cheat', 'cheating', 'cheater', 'cheated',
  
  // Reserved/Protected terms
  'dashy', 'dashyapp', 'dashyadmin', 'dashysupport',
  'facebook', 'twitter', 'instagram', 'youtube', 'google', 'microsoft', 'apple',
  'amazon', 'netflix', 'spotify', 'discord', 'reddit', 'tiktok', 'snapchat',
  'github', 'gitlab', 'bitbucket', 'stackoverflow',
  
  // Common offensive combinations
  'ihate', 'ilove', 'fuckyou', 'fuckoff', 'goaway', 'getlost',
  'stupid', 'idiot', 'idiots', 'moron', 'morons', 'dumb', 'dumbass',
  'loser', 'losers', 'lame', 'lamer',
  
  // Empty/null values
  'null', 'none', 'nothing', 'empty', 'void',
  
  // File system terms
  'con', 'prn', 'aux', 'nul', 'com1', 'com2', 'com3', 'com4', 'com5',
  'com6', 'com7', 'com8', 'com9', 'lpt1', 'lpt2', 'lpt3', 'lpt4',
  'lpt5', 'lpt6', 'lpt7', 'lpt8', 'lpt9',
  
  // SQL injection attempts
  'drop', 'delete', 'insert', 'update', 'select', 'union', 'exec', 'execute',
  'script', 'javascript', 'vbscript', 'onload', 'onerror',
  
  // XSS attempts
  'alert', 'prompt', 'confirm', 'eval', 'expression',
  
  // Path traversal
  '..', '../', '../../', '../../../',
  
  // Command injection
  'cmd', 'command', 'shell', 'bash', 'sh', 'powershell',
  
  // Other offensive terms
  'nazi', 'nazis', 'nazism', 'hitler', 'holocaust',
  'kkk', 'kkkk', 'kkkkk',
  'islamicstate', 'isis', 'isil', 'alqaeda', 'taliban',
]);

/**
 * Check if a username is blocked
 * @param {string} username - The username to check
 * @returns {boolean} - True if username is blocked, false otherwise
 */
export function isUsernameBlocked(username) {
  if (!username) return false;
  
  // Convert to lowercase for case-insensitive matching
  const lowerUsername = username.toLowerCase().trim();
  
  // Check exact match
  if (blockedUsernames.has(lowerUsername)) {
    return true;
  }
  
  // Check if username contains any blocked word
  for (const blockedWord of blockedUsernames) {
    if (lowerUsername.includes(blockedWord)) {
      return true;
    }
  }
  
  return false;
}

/**
 * Get a list of blocked username patterns (for admin reference)
 * @returns {Array<string>} - Array of blocked username patterns
 */
export function getBlockedUsernames() {
  return Array.from(blockedUsernames).sort();
}

export default {
  isUsernameBlocked,
  getBlockedUsernames
};


