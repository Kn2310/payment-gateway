const bodyParserConfig = {
  json: {
    encoding: 'utf-8' as const,
    limit: '1mb',
    strict: true,
    types: [
      'application/json',
      'application/json-patch+json',
      'application/vnd.api+json',
      'application/csp-report',
    ],
  },

  form: {
    encoding: 'utf-8' as const,
    limit: '1mb',
    queryString: {},
    convertEmptyStringsToNull: true,
    types: ['application/x-www-form-urlencoded'],
  },

  raw: {
    encoding: 'utf-8' as const,
    limit: '1mb',
    queryString: {},
    types: ['text/*', 'application/octet-stream'],
  },

  multipart: {
    autoProcess: true,
    convertEmptyStringsToNull: true,
    processManually: [] as string[],
    encoding: 'utf-8' as const,
    maxFields: 1000,
    limit: '20mb',
    types: ['multipart/form-data'],
  },
}

export default bodyParserConfig