'use strict';

const fs = require('fs');

function loadHar(harPathOrContent, weaver) {
  let harData;
  if (typeof harPathOrContent === 'string') {
    try {
      if (fs.existsSync(harPathOrContent)) {
        harData = JSON.parse(fs.readFileSync(harPathOrContent, 'utf8'));
      } else {
        harData = JSON.parse(harPathOrContent);
      }
    } catch (e) {
      throw new Error(`Failed to parse HAR: ${e.message}`);
    }
  } else {
    harData = harPathOrContent;
  }

  const entries = harData?.log?.entries || [];
  for (const entry of entries) {
    const req = entry.request;
    const res = entry.response;
    if (!req || !res) continue;

    const query = {};
    if (req.queryString) {
      req.queryString.forEach(q => {
        query[q.name] = q.value;
      });
    }

    const headers = {};
    if (res.headers) {
      res.headers.forEach(h => {
        headers[h.name.toLowerCase()] = h.value;
      });
    }

    let body = {};
    if (res.content?.text) {
      try {
        body = JSON.parse(res.content.text);
      } catch {
        body = res.content.text;
      }
    }

    const matcher = {
      path: req.url,
      method: req.method,
      query: Object.keys(query).length > 0 ? query : undefined
    };

    const mockResponse = {
      status: res.status,
      headers,
      body
    };

    weaver.mock(matcher, mockResponse);
  }
}

module.exports = { loadHar };
