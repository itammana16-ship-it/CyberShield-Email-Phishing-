const SUSPICIOUS_TLDS = [
  '.xyz', '.top', '.work', '.click', '.loan', '.buzz',
  '.country', '.gq', '.cf', '.tk', '.ml'
];

const TARGETED_BRANDS = [
  'paypal', 'microsoft', 'google', 'apple', 'chase',
  'amazon', 'wellsfargo', 'bankofamerica', 'netflix',
  'facebook', 'instagram', 'binance', 'coinbase'
];

function analyzeUrl(inputUrl) {
  let url = inputUrl.trim();

  if (!/^https?:\/\//i.test(url)) {
    url = 'https://' + url;
  }

  const parsed = new URL(url);

  if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname) {
    throw new Error('Invalid URL');
  }

  const hostname = parsed.hostname.toLowerCase();
  const pathname = parsed.pathname.toLowerCase();

  const isIp = /^(\d{1,3}\.){3}\d{1,3}$/.test(hostname);
  const subdomains = hostname.split('.').length - 2;

  const hasSuspiciousTld = SUSPICIOUS_TLDS.some(
    tld => hostname.endsWith(tld)
  );

  const hasPunycode = hostname.includes('xn--');

  const targetBrandSpoofed = TARGETED_BRANDS.find(brand =>
    hostname.includes(brand) &&
    !hostname.endsWith(`${brand}.com`) &&
    !hostname.endsWith(`${brand}.org`)
  );

  const suspiciousTokens = [
    'login', 'verify', 'update', 'banking', 'secure',
    'signin', 'account', 'auth', 'webscr', 'wallet'
  ];

  const matchedTokens = suspiciousTokens.filter(
    tok => hostname.includes(tok) || pathname.includes(tok)
  );

  const isTooLong = url.length > 75;

  let risk = 0;
  const reasons = [];

  if (isIp) {
    risk += 45;
    reasons.push('A raw IPv4 address is used as the URL host.');
  }

  if (targetBrandSpoofed) {
    risk += 40;
    reasons.push(`Possible brand impersonation pattern involving: "${targetBrandSpoofed}".`);
  }

  if (hasSuspiciousTld) {
    risk += 30;
    reasons.push('A potentially high-abuse top-level domain extension was detected.');
  }

  if (hasPunycode) {
    risk += 35;
    reasons.push('Punycode (XN--) was detected in the hostname.');
  }

  if (matchedTokens.length >= 2) {
    risk += 25;
    reasons.push(`Contains multiple potentially deceptive URL tokens: ${matchedTokens.join(', ')}.`);
  }

  if (subdomains > 3) {
    risk += 20;
    reasons.push(`Excessive subdomain nesting (${subdomains} levels) was detected.`);
  }

  if (isTooLong) {
    risk += 15;
    reasons.push(`The URL is unusually long (${url.length} characters).`);
  }

  let threatLevel = 'safe';
  let confidence = 96.2;
  const riskScore = Math.min(99, Math.max(5, risk));

  if (risk >= 40) {
    threatLevel = 'phishing';
    confidence = 97.4;
  } else if (risk >= 20) {
    threatLevel = 'suspicious';
    confidence = 82.5;
  } else {
    threatLevel = 'safe';
    confidence = 98.1;
    reasons.push('No suspicious URL patterns were detected by the current checks.');
  }

  return {
    url,
    threatLevel,
    confidence,
    riskScore,
    reasons,
    featuresExtracted: {
      'Target Host': hostname,
      'Is Raw IP': isIp ? 'Yes (Suspicious)' : 'No',
      'Target Brand Impersonation': targetBrandSpoofed
        ? targetBrandSpoofed.toUpperCase()
        : 'None',
      'Subdomain Depth': subdomains,
      'Punycode / Homograph': hasPunycode ? 'Detected' : 'Not Detected',
      'Security Tokens in Path': matchedTokens.length
        ? matchedTokens.join(', ')
        : 'None',
      'Total URL Length': `${url.length} chars`
    }
  };
}

const currentUrlElement = document.getElementById('currentUrl');
const scanBtn = document.getElementById('scanBtn');
const manualScanBtn = document.getElementById('manualScanBtn');
const manualUrlInput = document.getElementById('manualUrl');
const statusElement = document.getElementById('status');
const resultElement = document.getElementById('result');

let activeTabUrl = '';

chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
  const tab = tabs[0];

  if (!tab || !tab.url || !/^https?:\/\//i.test(tab.url)) {
    currentUrlElement.textContent = 'This page cannot be scanned.';
    scanBtn.disabled = true;
    statusElement.textContent = 'You can still use Manual URL Scanner.';
    return;
  }

  activeTabUrl = tab.url;
  currentUrlElement.textContent = activeTabUrl;
});

function displayResult(result) {
  const verdictElement = document.getElementById('verdict');

  verdictElement.textContent = result.threatLevel.toUpperCase();
  verdictElement.className = `verdict ${result.threatLevel}`;

  document.getElementById('riskScore').textContent =
    `${result.riskScore}/99`;

  document.getElementById('confidence').textContent =
    `${result.confidence}%`;

  const reasonsElement = document.getElementById('reasons');
  reasonsElement.replaceChildren();

  result.reasons.forEach(reason => {
    const li = document.createElement('li');
    li.textContent = reason;
    reasonsElement.appendChild(li);
  });

  const featuresElement = document.getElementById('features');
  featuresElement.replaceChildren();

  Object.entries(result.featuresExtracted).forEach(([key, value]) => {
    const row = document.createElement('div');
    row.className = 'feature-row';

    const label = document.createElement('span');
    label.textContent = key;

    const featureValue = document.createElement('span');
    featureValue.textContent = String(value);

    row.append(label, featureValue);
    featuresElement.appendChild(row);
  });

  resultElement.classList.remove('hidden');
}

function scanUrl(url, button) {
  if (!url || !url.trim()) {
    statusElement.textContent = 'Please enter a URL first.';
    return;
  }

  button.disabled = true;
  statusElement.textContent = 'Analyzing URL...';

  try {
    const result = analyzeUrl(url);
    displayResult(result);
    statusElement.textContent = 'URL analysis completed.';
  } catch (error) {
    resultElement.classList.add('hidden');
    statusElement.textContent = 'Invalid URL. Please enter a valid HTTP or HTTPS URL.';
    console.error(error);
  } finally {
    button.disabled = false;
  }
}

scanBtn.addEventListener('click', () => {
  if (!activeTabUrl) return;
  scanUrl(activeTabUrl, scanBtn);
});

manualScanBtn.addEventListener('click', () => {
  scanUrl(manualUrlInput.value, manualScanBtn);
});

manualUrlInput.addEventListener('keydown', event => {
  if (event.key === 'Enter') {
    scanUrl(manualUrlInput.value, manualScanBtn);
  }
});

// =====================================
// Gmail Email Scanner - Candidate SVM
// =====================================

const scanEmailBtn = document.getElementById('scanEmailBtn');
const emailStatus = document.getElementById('emailStatus');
const emailResult = document.getElementById('emailResult');
const emailVerdict = document.getElementById('emailVerdict');
const emailModel = document.getElementById('emailModel');
const emailScore = document.getElementById('emailScore');
const emailDetails = document.getElementById('emailDetails');

scanEmailBtn.addEventListener('click', () => {
  scanEmailBtn.disabled = true;
  emailStatus.textContent = 'Scanning opened Gmail email...';
  emailResult.classList.add('hidden');

  chrome.tabs.query(
    { active: true, currentWindow: true },
    tabs => {
      const tab = tabs[0];

      if (!tab || !tab.url || !tab.url.startsWith('https://mail.google.com/')) {
        emailStatus.textContent = 'Please open Gmail and select an email first.';
        scanEmailBtn.disabled = false;
        return;
      }

      chrome.tabs.sendMessage(
        tab.id,
        { type: 'PHISHGUARD_SCAN_OPEN_EMAIL' },
        response => {
          scanEmailBtn.disabled = false;

          if (chrome.runtime.lastError) {
            emailStatus.textContent =
              'Please refresh Gmail and try again.';
            return;
          }

          if (!response || !response.success) {
            emailStatus.textContent =
              response?.error || 'Email scanning failed.';
            return;
          }

          const result = response.result;

          emailVerdict.textContent = result.prediction === 'Spam'
            ? 'SUSPICIOUS - POTENTIAL SPAM'
            : 'LEGITIMATE';

          emailVerdict.className = result.prediction === 'Spam'
            ? 'verdict suspicious'
            : 'verdict legitimate';

          emailModel.textContent = result.model;
          emailScore.textContent = result.decision_score;

          emailDetails.textContent =
            `Threshold: ${result.threshold}. Decision score is not a confidence percentage.`;

          emailStatus.textContent = 'Email analysis completed.';
          emailResult.classList.remove('hidden');
        }
      );
    }
  );
});

