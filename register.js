'use strict';

// This file is preloaded via NODE_OPTIONS=--require request-weaver/register
// It activates the weaver automatically — no import needed in app code

const weaver = require('./src/weaver');
weaver.activate();
