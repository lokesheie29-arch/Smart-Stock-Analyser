import { syncRecentNseDays } from './nseFetcher';

async function main() {
  console.log('Starting NSE EOD website sync...');
  const result = await syncRecentNseDays(120);
  console.log(
    `NSE sync complete: latest=${result.latestNseDate}, cachedDates=${result.totalCachedDates}, newlyFetched=${result.fetchedDates.length}, marketStatus=${result.marketStatus}`
  );
}

main().catch((err) => {
  console.error('NSE sync failed:', err);
  process.exit(1);
});
