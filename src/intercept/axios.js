'use strict';

let _create = null;

function patchAxios(weaver) {
  let axios;
  try { axios = require('axios'); } catch { return; }
  if (_create) return;

  const runner = weaver.getRunner();

  function addInterceptor(instance) {
    instance.interceptors.request.use(async (config) => {
      if (!weaver.areModesActive(config.url)) {
        return config;
      }

      let body = {};
      if (config.data) {
        try { body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data; } catch { body = {}; }
      }

      const originalFn = async (req) => {
        config.data    = req.body;
        config.headers = { ...config.headers, ...req.headers };
        return config;
      };

      const result = await runner(originalFn, config.url, {
        method:  config.method,
        headers: config.headers,
        body
      });

      return Array.isArray(result) ? result[result.length - 1] : result;
    });
  }

  addInterceptor(axios);

  _create = axios.create.bind(axios);
  axios.create = function (...args) {
    const instance = _create(...args);
    addInterceptor(instance);
    return instance;
  };
}

function unpatchAxios() {
  if (!_create) return;
  let axios;
  try { axios = require('axios'); } catch { return; }
  
  axios.create = _create;
  _create = null;
}

module.exports = { patchAxios, unpatchAxios };
