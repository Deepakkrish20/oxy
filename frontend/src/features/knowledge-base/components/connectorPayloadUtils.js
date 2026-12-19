export function getInitialConnectorFields(connectorType) {
  switch (connectorType) {
    case 'github':
      return { owner: '', repo: '', path: '', ref: 'main', token: '' };
    case 'google_drive':
      return { folder_id: '', max_files: '25', access_token: '' };
    case 'notion':
      return { database_id: '', max_pages: '25', token: '' };
    case 'slack':
      return { channel_ids: '', lookback_days: '30', token: '' };
    case 'web_url':
    default:
      return { url: '' };
  }
}

export function buildConnectorPayloads(connectorType, fields) {
  if (connectorType === 'github') {
    const config = {
      owner: (fields.owner || '').trim(),
      repo: (fields.repo || '').trim(),
      path: (fields.path || '').trim(),
      ref: (fields.ref || 'main').trim() || 'main',
    };
    const credentials = fields.token?.trim() ? { token: fields.token.trim() } : {};
    return { config, credentials };
  }

  if (connectorType === 'google_drive') {
    const config = {
      ...(fields.folder_id?.trim() ? { folder_id: fields.folder_id.trim() } : {}),
      max_files: Number(fields.max_files) || 25,
    };
    const credentials = fields.access_token?.trim()
      ? { access_token: fields.access_token.trim() }
      : {};
    return { config, credentials };
  }

  if (connectorType === 'notion') {
    const config = {
      ...(fields.database_id?.trim() ? { database_id: fields.database_id.trim() } : {}),
      max_pages: Number(fields.max_pages) || 25,
    };
    const credentials = fields.token?.trim() ? { token: fields.token.trim() } : {};
    return { config, credentials };
  }

  if (connectorType === 'slack') {
    const rawChannels = (fields.channel_ids || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const config = {
      ...(rawChannels.length > 0 ? { channel_ids: rawChannels } : {}),
      lookback_days: Number(fields.lookback_days) || 30,
    };
    const credentials = fields.token?.trim() ? { token: fields.token.trim() } : {};
    return { config, credentials };
  }

  return {
    config: { url: (fields.url || '').trim() },
    credentials: {},
  };
}
