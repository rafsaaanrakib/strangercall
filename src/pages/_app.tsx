import type { AppProps } from "next/app";
import Head from "next/head";
import "@/styles/globals.css";

export default function App({ Component, pageProps }: AppProps) {
  return (
    <>
      <Head>
        <title>strangercall.live — anonymous voice calls</title>
        <meta name="description" content="Anonymous voice calls with random strangers. No accounts. No recordings." />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/favicon.ico" />
        {/* Open Graph */}
        <meta property="og:title" content="strangercall.live" />
        <meta property="og:description" content="Anonymous voice calls with random strangers." />
        <meta property="og:url" content="https://strangercall.live" />
      </Head>
      <Component {...pageProps} />
    </>
  );
}
