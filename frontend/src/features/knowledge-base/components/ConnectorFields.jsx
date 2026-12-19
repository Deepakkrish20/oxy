export function ConnectorFields({ connectorType, fields, onChange }) {
  const inputClass = 'onyx-input text-xs';

  const setField = (key, value) => {
    onChange({ ...fields, [key]: value });
  };

  if (connectorType === 'github') {
    return (
      <>
        <input
          type="text"
          required
          value={fields.owner || ''}
          onChange={(e) => setField('owner', e.target.value)}
          placeholder="GitHub owner / org"
          aria-label="GitHub owner"
          className={inputClass}
        />
        <input
          type="text"
          required
          value={fields.repo || ''}
          onChange={(e) => setField('repo', e.target.value)}
          placeholder="Repository name"
          aria-label="GitHub repository"
          className={inputClass}
        />
        <input
          type="text"
          value={fields.path || ''}
          onChange={(e) => setField('path', e.target.value)}
          placeholder="Optional folder path (e.g. docs)"
          aria-label="GitHub path"
          className={inputClass}
        />
        <input
          type="password"
          value={fields.token || ''}
          onChange={(e) => setField('token', e.target.value)}
          placeholder="Optional GitHub PAT"
          aria-label="GitHub token"
          className={inputClass}
        />
      </>
    );
  }

  if (connectorType === 'google_drive') {
    return (
      <>
        <input
          type="password"
          required
          value={fields.access_token || ''}
          onChange={(e) => setField('access_token', e.target.value)}
          placeholder="Google OAuth Access Token"
          aria-label="Google Drive access token"
          className={inputClass}
        />
        <input
          type="text"
          value={fields.folder_id || ''}
          onChange={(e) => setField('folder_id', e.target.value)}
          placeholder="Optional Drive Folder ID"
          aria-label="Google Drive folder ID"
          className={inputClass}
        />
        <input
          type="number"
          min={1}
          max={200}
          value={fields.max_files || '25'}
          onChange={(e) => setField('max_files', e.target.value)}
          placeholder="Max files"
          aria-label="Max Google Drive files"
          className={inputClass}
        />
      </>
    );
  }

  if (connectorType === 'notion') {
    return (
      <>
        <input
          type="password"
          required
          value={fields.token || ''}
          onChange={(e) => setField('token', e.target.value)}
          placeholder="Notion Integration Token (secret_...)"
          aria-label="Notion integration token"
          className={inputClass}
        />
        <input
          type="text"
          value={fields.database_id || ''}
          onChange={(e) => setField('database_id', e.target.value)}
          placeholder="Optional Notion Database ID"
          aria-label="Notion database ID"
          className={inputClass}
        />
        <input
          type="number"
          min={1}
          max={200}
          value={fields.max_pages || '25'}
          onChange={(e) => setField('max_pages', e.target.value)}
          placeholder="Max pages"
          aria-label="Max Notion pages"
          className={inputClass}
        />
      </>
    );
  }

  if (connectorType === 'slack') {
    return (
      <>
        <input
          type="password"
          required
          value={fields.token || ''}
          onChange={(e) => setField('token', e.target.value)}
          placeholder="Slack Bot Token (xoxb-...)"
          aria-label="Slack bot token"
          className={inputClass}
        />
        <input
          type="text"
          value={fields.channel_ids || ''}
          onChange={(e) => setField('channel_ids', e.target.value)}
          placeholder="Channel IDs comma-separated (optional)"
          aria-label="Slack channel IDs"
          className={inputClass}
        />
        <input
          type="number"
          min={1}
          max={365}
          value={fields.lookback_days || '30'}
          onChange={(e) => setField('lookback_days', e.target.value)}
          placeholder="Lookback days"
          aria-label="Slack lookback days"
          className={inputClass}
        />
      </>
    );
  }

  return (
    <input
      type="url"
      required
      value={fields.url || ''}
      onChange={(e) => setField('url', e.target.value)}
      placeholder="https://example.com/docs"
      aria-label="Source URL"
      className={`${inputClass} md:col-span-2`}
    />
  );
}
