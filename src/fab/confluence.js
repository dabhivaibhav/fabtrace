import api, { route } from '@forge/api';

async function readJson(response, what) {
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`${what} failed (${response.status}): ${body.slice(0, 300)}`);
  }
  const text = await response.text();
  return text ? JSON.parse(text) : {};
}

// Confluence always runs as the user, so pages are created with their own permissions.
const confluence = () => api.asUser();

// Team spaces come as 'global' (classic) or 'collaboration' / 'knowledge_base' (created in the new
// Confluence UI). Personal, system and onboarding spaces are left out of the picker.
const HIDDEN_SPACE_TYPES = new Set(['personal', 'system', 'onboarding', 'xflow_sample_space']);

export async function listSpaces() {
  const data = await readJson(
    await confluence().requestConfluence(route`/wiki/api/v2/spaces?limit=250&status=current&sort=name`),
    'List Confluence spaces'
  );
  return (data.results || []).filter((s) => !HIDDEN_SPACE_TYPES.has(s.type)).map((s) => ({ id: s.id, key: s.key, name: s.name }));
}

async function spaceIdForKey(spaceKey) {
  const data = await readJson(
    await confluence().requestConfluence(route`/wiki/api/v2/spaces?keys=${spaceKey}`),
    'Find Confluence space'
  );
  const space = (data.results || [])[0];
  if (!space) throw new Error(`No Confluence space with key "${spaceKey}" that you can access.`);
  return space.id;
}

/** Creates a page and returns its id, title and URL. */
export async function createPage({ spaceKey, title, body, siteUrl }) {
  const spaceId = await spaceIdForKey(spaceKey);
  const page = await readJson(
    await confluence().requestConfluence(route`/wiki/api/v2/pages`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ spaceId, status: 'current', title, body: { representation: 'storage', value: body } }),
    }),
    'Create Confluence page'
  );
  const base = page._links?.base || (siteUrl ? `${siteUrl}/wiki` : '');
  return { id: page.id, title, url: page._links?.webui ? `${base}${page._links.webui}` : base };
}
