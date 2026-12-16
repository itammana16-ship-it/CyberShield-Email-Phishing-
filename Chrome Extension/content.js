(() => {
  const pageInfo = {
    url: window.location.href,
    hostname: window.location.hostname,
    title: document.title
  };

  chrome.runtime.sendMessage({
    type: 'PHISHGUARD_PAGE_INFO',
    data: pageInfo
  });

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {

    // Scan selected text (Right-click scanner)
    if (message.type === 'PHISHGUARD_SCAN_SELECTED_TEXT') {
      const selectedText = (message.text || '').trim();

      if (!selectedText) {
        alert('PhishGuard: Please select some text first.');
        return;
      }

      showLoading();

      chrome.runtime.sendMessage({
        type: 'PHISHGUARD_SCAN_TEXT',
        text: selectedText
      }, (response) => {
        if (chrome.runtime.lastError) {
          showResult('Error', chrome.runtime.lastError.message);
          return;
        }

        if (!response || !response.success) {
          showResult('Scan Failed', response?.error || 'Unable to scan text.');
          return;
        }

        displayScanResult(response.result);
      });

      return;
    }

    // Scan currently opened Gmail email
    if (message.type === 'PHISHGUARD_SCAN_OPEN_EMAIL') {

      if (window.location.hostname !== 'mail.google.com') {
        sendResponse({
          success: false,
          error: 'Please open Gmail first.'
        });
        return;
      }

      const emailElements = document.querySelectorAll(
        '[role="main"] .a3s'
      );

      const fallbackElements = document.querySelectorAll('.a3s');

      const visibleEmails = Array.from(
        emailElements.length ? emailElements : fallbackElements
      ).filter(element => {
        return element.getClientRects().length > 0 &&
          element.innerText.trim().length > 10;
      });

      if (!visibleEmails.length) {
        sendResponse({
          success: false,
          error: 'No opened email found. Please open an email in Gmail first.'
        });
        return;
      }

      // Select only the last visible message body
      const emailBody = visibleEmails[visibleEmails.length - 1]
        .innerText.trim();

      const subjectElement = document.querySelector('h2.hP');
      const subject = subjectElement
        ? subjectElement.innerText.trim()
        : '';

      const emailText = `Subject: ${subject}\n\n${emailBody}`;

      chrome.runtime.sendMessage({
        type: 'PHISHGUARD_SCAN_TEXT',
        text: emailText
      }, (response) => {
        if (chrome.runtime.lastError) {
          sendResponse({
            success: false,
            error: chrome.runtime.lastError.message
          });
          return;
        }

        sendResponse(response || {
          success: false,
          error: 'Unable to scan this email.'
        });
      });

      return true;
    }
  });

  function displayScanResult(result) {
    const status = result.prediction === 'Spam'
      ? 'Suspicious - Potential Spam'
      : 'Legitimate';

    showResult(
      status,
      `Model: ${result.model}\nDecision Score: ${result.decision_score}\nThreshold: ${result.threshold}`
    );
  }

  function showLoading() {
    showResult('Scanning...', 'PhishGuard is analyzing the selected text.');
  }

  function showResult(title, details) {
    const oldPanel = document.getElementById('phishguard-result-panel');
    if (oldPanel) oldPanel.remove();

    const panel = document.createElement('div');
    panel.id = 'phishguard-result-panel';

    Object.assign(panel.style, {
      position: 'fixed',
      top: '20px',
      right: '20px',
      zIndex: '2147483647',
      width: '320px',
      padding: '18px',
      background: '#101c2d',
      color: '#ffffff',
      border: '1px solid #334b68',
      borderRadius: '12px',
      boxShadow: '0 8px 30px rgba(0,0,0,0.35)',
      fontFamily: 'Arial, sans-serif',
      whiteSpace: 'pre-line'
    });

    const heading = document.createElement('div');
    heading.textContent = 'PhishGuard - ' + title;
    heading.style.fontWeight = 'bold';
    heading.style.marginBottom = '12px';

    const body = document.createElement('div');
    body.textContent = details;
    body.style.fontSize = '13px';
    body.style.lineHeight = '1.6';

    const close = document.createElement('button');
    close.textContent = 'Close';

    Object.assign(close.style, {
      marginTop: '14px',
      padding: '7px 16px',
      border: 'none',
      borderRadius: '6px',
      cursor: 'pointer'
    });

    close.addEventListener('click', () => panel.remove());

    panel.append(heading, body, close);
    document.body.appendChild(panel);
  }
})();
