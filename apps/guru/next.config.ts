import { appConfig } from "@imajilearn/ui/next-config";

export default appConfig({
  // The sample lesson needs the media viewers from T-07. Until then its links open the feature tour.
  redirects: async () => [{ source: "/demo", destination: "/#fitur", permanent: false }],
});
