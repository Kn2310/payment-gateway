import proxyAddr from "proxy-addr";

export const appKey = process.env.APP_KEY!;

export const http = {
  allowMethodSpoofing: false,
  subdomainOffset: 2,
  generateRequestId: false,

  trustProxy: proxyAddr.compile(["loopback", "uniquelocal"]),

  cookie: {
    domain: "",
    path: "/",
    maxAge: "2h",
    httpOnly: true,
    secure: false,
    sameSite: false as const,
  },
};
