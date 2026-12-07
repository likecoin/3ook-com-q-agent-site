import type { PostHog } from 'posthog-js';

// Same project as 3ook.com: the cookie sits on .3ook.com,
// so a visitor keeps one identity when following links into the store.
// Loaded as its own chunk so it never delays the first paint.
// Local previews stay out of the production project.
const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
const client: Promise<PostHog | undefined> = isLocal
  ? Promise.resolve(undefined)
  : import('posthog-js').then(({ default: posthog }) => {
    posthog.init('phc_VOXrU28p44Z0coehNjKThwVPK5dO0A6xwQTQqThWI1c', {
      api_host: 'https://us.i.posthog.com',
      defaults: '2025-05-24',
      person_profiles: 'identified_only',
    });
    return posthog;
  }).catch(() => undefined);

// Sent at once by beacon, because most tracked clicks leave the page.
export function track(event: string, properties: Record<string, string>): void {
  void client.then(posthog => posthog?.capture(event, properties, { send_instantly: true, transport: 'sendBeacon' }));
}
