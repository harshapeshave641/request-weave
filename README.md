# Request Weaver Mock

A lightweight, universal HTTP interception and API mocking framework. It intercepts requests globally across `fetch`, `XMLHttpRequest`, `axios`, and standard Node.js `http`/`https` calls, allowing you to define mock responses, repeat requests, mutate headers/bodies, and perform testing assertions without modifying your source code.

## Installation

```bash
npm install request-weaver-mock
```

## Quick Start

```javascript
const weaver = require('request-weaver-mock');

// 1. Configure a mock for a specific route
weaver.mock('/api/users', {
  status: 200,
  body: [
    { id: 1, name: 'Alice' },
    { id: 2, name: 'Bob' }
  ]
});

// 2. Activate the interceptor
weaver.activate();

// 3. Make HTTP requests normally (will resolve with mocked response)
fetch('https://api.example.com/api/users')
  .then(res => res.json())
  .then(data => {
    console.log(data); // [{ id: 1, name: 'Alice' }, { id: 2, name: 'Bob' }]
  });

// 4. Clean up / Restore native environment when finished
weaver.deactivate();
```

## Features

- **Universal Interception:** Works seamlessly across browser (`fetch`, `XHR`) and Node.js (`http`, `https`, `axios`) runtimes.
- **Dynamic Mocking:** Bypasses actual network requests for mocked routes.
- **Payload Mutation:** Inject body fields or alter header structures dynamically for specific integration testing paths.
- **Test Automation Utilities:** Exposes helper modules like sequential/race request runners, parallel stress-testing modes, and response-assertion layers.
