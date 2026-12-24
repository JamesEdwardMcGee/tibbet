// Static asset server for the Tibbet PWA. The `spa` flag in deploy.json
// serves index.html for client-side routes such as /tools/clean-paste.
export default {
  async fetch(request, env) {
    return env.ASSETS.fetch(request);
  },
};
