'use strict';

const { patchFetch, unpatchFetch } = require('./fetch');
const { patchXHR, unpatchXHR } = require('./xhr');
const { patchNodeHttp, unpatchNodeHttp } = require('./node-http');
const { patchAxios, unpatchAxios } = require('./axios');

function patchAll(weaver) {
  patchFetch(weaver);
  patchXHR(weaver);
  patchNodeHttp(weaver);
  patchAxios(weaver);
}

function unpatchAll() {
  unpatchFetch();
  unpatchXHR();
  unpatchNodeHttp();
  unpatchAxios();
}

module.exports = { patchAll, unpatchAll };
