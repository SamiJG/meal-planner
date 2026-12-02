import Head from 'next/head'

export default function Home() {
  return (
    <>
      <Head>
        <title>Family Meal Planner</title>
        <meta
          name="description"
          content="Plan meals for the whole family, then do the weekly shop"
        />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/favicon.ico" />
      </Head>
      <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center gap-4 p-8 text-center">
        <h1 className="text-4xl font-bold text-gray-900">Family Meal Planner</h1>
        <p className="text-lg text-gray-600">
          Plan meals for every day based on who&apos;s in and what they like,
          then do the online shop.
        </p>
      </main>
    </>
  )
}
