import { StockMetadata } from './types';

export interface SubSectorCatalogEntry {
  sector: string;
  subSector: string;
  nseCount: number;
}

/**
 * Complete NSE Sub-Sector taxonomy with full NSE listed stock counts
 * matching the Freedom Analytics Sub-Sector Outlook universe (72 sub-sectors).
 */
export const NSE_SUBSECTORS: SubSectorCatalogEntry[] = [
  // Auto
  { sector: 'Auto', subSector: 'Auto Components', nseCount: 71 },
  { sector: 'Auto', subSector: 'Automobiles', nseCount: 26 },
  { sector: 'Auto', subSector: 'Automotive - OEM', nseCount: 15 },
  { sector: 'Auto', subSector: 'Tyres', nseCount: 12 },

  // Capital Markets
  { sector: 'Capital Markets', subSector: 'Asset Mgmt & Broking', nseCount: 46 },

  // Chemicals
  { sector: 'Chemicals', subSector: 'Agri Inputs', nseCount: 68 },
  { sector: 'Chemicals', subSector: 'Bulk Chemicals', nseCount: 45 },
  { sector: 'Chemicals', subSector: 'Dyes & Pigments', nseCount: 20 },
  { sector: 'Chemicals', subSector: 'Specialty Chemicals', nseCount: 63 },

  // Consumer Durables
  { sector: 'Consumer Durables', subSector: 'Consumer Durables', nseCount: 41 },

  // Consumption
  { sector: 'Consumption', subSector: 'Alcoholic Beverages', nseCount: 14 },
  { sector: 'Consumption', subSector: 'Apparel Manufacturing & Retail', nseCount: 18 },
  { sector: 'Consumption', subSector: 'Consumer Discretionary', nseCount: 43 },
  { sector: 'Consumption', subSector: 'Consumer Staples', nseCount: 72 },
  { sector: 'Consumption', subSector: 'Footwear & Leather', nseCount: 16 },
  { sector: 'Consumption', subSector: 'Jewelry', nseCount: 33 },
  { sector: 'Consumption', subSector: 'Paints & Coatings', nseCount: 9 },
  { sector: 'Consumption', subSector: 'Restaurants & QSR', nseCount: 9 },
  { sector: 'Consumption', subSector: 'Retail', nseCount: 35 },
  { sector: 'Consumption', subSector: 'Textile - Spinning', nseCount: 55 },
  { sector: 'Consumption', subSector: 'Textiles - Processing', nseCount: 37 },
  { sector: 'Consumption', subSector: 'Textiles & Apparel', nseCount: 51 },

  // Core Housing
  { sector: 'Core Housing', subSector: 'Ceramic & Stone Products', nseCount: 21 },

  // Defence
  { sector: 'Defence', subSector: 'Defense & Aerospace', nseCount: 31 },

  // Energy
  { sector: 'Energy', subSector: 'Cable', nseCount: 18 },
  { sector: 'Energy', subSector: 'Electrical Equipment', nseCount: 58 },
  { sector: 'Energy', subSector: 'Heavy Electrical Equipment', nseCount: 31 },
  { sector: 'Energy', subSector: 'Power Generation', nseCount: 47 },

  // Financial Services
  { sector: 'Financial Services', subSector: 'Finance - Housing', nseCount: 17 },
  { sector: 'Financial Services', subSector: 'Finance - Investment', nseCount: 40 },
  { sector: 'Financial Services', subSector: 'Finance - Others', nseCount: 27 },
  { sector: 'Financial Services', subSector: 'Insurance', nseCount: 13 },
  { sector: 'Financial Services', subSector: 'NBFCs', nseCount: 77 },
  { sector: 'Financial Services', subSector: 'Private Banks', nseCount: 29 },
  { sector: 'Financial Services', subSector: 'PSU Banks', nseCount: 12 },

  // FMCG
  { sector: 'FMCG', subSector: 'Agri Commodities', nseCount: 65 },

  // Healthcare
  { sector: 'Healthcare', subSector: 'Healthcare Devices & Biotech', nseCount: 15 },
  { sector: 'Healthcare', subSector: 'Hospitals & Diagnostics', nseCount: 36 },

  // Infrastructure
  { sector: 'Infrastructure', subSector: 'Cement & Materials', nseCount: 58 },
  { sector: 'Infrastructure', subSector: 'Infra & Construction', nseCount: 69 },

  // IT
  { sector: 'IT', subSector: 'BPO Services', nseCount: 28 },
  { sector: 'IT', subSector: 'Consumer Platforms', nseCount: 21 },
  { sector: 'IT', subSector: 'IT Products & Platforms', nseCount: 55 },
  { sector: 'IT', subSector: 'IT Services', nseCount: 27 },
  { sector: 'IT', subSector: 'IT Software', nseCount: 64 },

  // Manufacturing
  { sector: 'Manufacturing', subSector: 'Batteries', nseCount: 7 },
  { sector: 'Manufacturing', subSector: 'Engineering - Construction', nseCount: 52 },
  { sector: 'Manufacturing', subSector: 'Engineering - Industrial Equipments', nseCount: 62 },
  { sector: 'Manufacturing', subSector: 'Industrial - Pumps/Engines', nseCount: 14 },
  { sector: 'Manufacturing', subSector: 'Industrials', nseCount: 77 },
  { sector: 'Manufacturing', subSector: 'Packaging', nseCount: 48 },
  { sector: 'Manufacturing', subSector: 'Plastic Products', nseCount: 59 },

  // Media
  { sector: 'Media', subSector: 'Media & Entertainment', nseCount: 42 },
  { sector: 'Media', subSector: 'Publishing & Print', nseCount: 21 },
  { sector: 'Media', subSector: 'TV & Broadcasting', nseCount: 18 },

  // Metal
  { sector: 'Metal', subSector: 'Ferrous Metals', nseCount: 68 },
  { sector: 'Metal', subSector: 'Metal Products', nseCount: 81 },
  { sector: 'Metal', subSector: 'Non-Ferrous Metals', nseCount: 21 },

  // Oil & Gas
  { sector: 'Oil & Gas', subSector: 'Oil & Gas', nseCount: 46 },

  // Pharma
  { sector: 'Pharma', subSector: 'Pharmaceuticals - APIs', nseCount: 32 },
  { sector: 'Pharma', subSector: 'Pharmaceuticals - Large & Mid', nseCount: 27 },
  { sector: 'Pharma', subSector: 'Pharmaceuticals - Small', nseCount: 77 },

  // Railways PSU
  { sector: 'Railways PSU', subSector: 'Railways', nseCount: 12 },

  // Realty
  { sector: 'Realty', subSector: 'Real Estate', nseCount: 65 },

  // Services
  { sector: 'Services', subSector: 'Diversified / Others', nseCount: 30 },
  { sector: 'Services', subSector: 'EdTech', nseCount: 21 },
  { sector: 'Services', subSector: 'HR & Staffing', nseCount: 20 },
  { sector: 'Services', subSector: 'Telecom', nseCount: 33 },
  { sector: 'Services', subSector: 'Trading', nseCount: 59 },

  // Tourism
  { sector: 'Tourism', subSector: 'Hotels & Resorts', nseCount: 48 },

  // Transportation & Logistics
  { sector: 'Transportation & Logistics', subSector: 'Logistics', nseCount: 68 },
  { sector: 'Transportation & Logistics', subSector: 'Shipping / Port / Airlines', nseCount: 18 },
];

export const BENCHMARK_INDEX: StockMetadata = {
  symbol: 'NIFTY50',
  yahooSymbol: '^NSEI',
  name: 'Nifty 50',
  sector: 'Broad Market',
  subSector: 'Large Cap Index',
  mc: 'Large Cap',
  isIndex: true,
  pe: 21,
};

export const MARKET_INDICES: StockMetadata[] = [
  BENCHMARK_INDEX,
  {
    symbol: 'NEXT50',
    yahooSymbol: '^NSMIDCP',
    name: 'Nifty Next 50',
    sector: 'Broad Market',
    subSector: 'Next 50 Index',
    mc: 'Large Cap',
    isIndex: true,
    pe: 19,
  },
  {
    symbol: 'NIFTY500',
    yahooSymbol: '^CRSLDX',
    name: 'Nifty 500',
    sector: 'Broad Market',
    subSector: 'Broad Index',
    mc: 'Large Cap',
    isIndex: true,
    pe: 23,
  },
  {
    symbol: 'MIDCAP100',
    yahooSymbol: '^CNXMIDCAP',
    name: 'Midcap 100',
    sector: 'Broad Market',
    subSector: 'Midcap Index',
    mc: 'Mid Cap',
    isIndex: true,
    pe: 30,
  },
  {
    symbol: 'SMALLCAP100',
    yahooSymbol: '^CNXSC',
    name: 'Smallcap 100',
    sector: 'Broad Market',
    subSector: 'Smallcap Index',
    mc: 'Small Cap',
    isIndex: true,
    pe: 33,
  },
  {
    symbol: 'MICROCAP250',
    yahooSymbol: '^CNXSC',
    name: 'Microcap 250',
    sector: 'Broad Market',
    subSector: 'Microcap Index',
    mc: 'Small Cap',
    isIndex: true,
    pe: 29,
  },
];

export const STOCK_UNIVERSE: StockMetadata[] = [
  // Auto
  { symbol: 'ROLEXRINGS', yahooSymbol: 'ROLEXRINGS.NS', name: 'Rolex Rings Limited', sector: 'Auto', subSector: 'Auto Components', mc: 'Small Cap' },
  { symbol: 'SHARDAMOTR', yahooSymbol: 'SHARDAMOTR.NS', name: 'Sharda Motor Industries', sector: 'Auto', subSector: 'Auto Components', mc: 'Small Cap' },
  { symbol: 'SHANTIGEAR', yahooSymbol: 'SHANTIGEAR.NS', name: 'Shanthi Gears Limited', sector: 'Auto', subSector: 'Auto Components', mc: 'Small Cap' },
  { symbol: 'CARRARO', yahooSymbol: 'CARRARO.NS', name: 'Carraro India Limited', sector: 'Auto', subSector: 'Auto Components', mc: 'Small Cap' },
  { symbol: 'RACLGEAR', yahooSymbol: 'RACLGEAR.NS', name: 'RACL Geartech Limited', sector: 'Auto', subSector: 'Auto Components', mc: 'Small Cap' },
  { symbol: 'MOTHERSON', yahooSymbol: 'MOTHERSON.NS', name: 'Samvardhana Motherson', sector: 'Auto', subSector: 'Auto Components', mc: 'Large Cap' },
  { symbol: 'FORCEMOT', yahooSymbol: 'FORCEMOT.NS', name: 'Force Motors Limited', sector: 'Auto', subSector: 'Automobiles', mc: 'Small Cap' },
  { symbol: 'ATHERENERG', yahooSymbol: 'ATHERENERG.NS', name: 'Ather Energy Limited', sector: 'Auto', subSector: 'Automobiles', mc: 'Small Cap' },
  { symbol: 'EICHERMOT', yahooSymbol: 'EICHERMOT.NS', name: 'Eicher Motors Limited', sector: 'Auto', subSector: 'Automobiles', mc: 'Large Cap' },
  { symbol: 'TMPV', yahooSymbol: 'TMPV.NS', name: 'Tata Motors Passenger Veh', sector: 'Auto', subSector: 'Automotive - OEM', mc: 'Large Cap' },
  { symbol: 'TMCV', yahooSymbol: 'TMCV.NS', name: 'Tata Motors Commercial Veh', sector: 'Auto', subSector: 'Automotive - OEM', mc: 'Large Cap' },
  { symbol: 'MARUTI', yahooSymbol: 'MARUTI.NS', name: 'Maruti Suzuki India Ltd', sector: 'Auto', subSector: 'Automotive - OEM', mc: 'Large Cap' },
  { symbol: 'M&M', yahooSymbol: 'M&M.NS', name: 'Mahindra & Mahindra Ltd', sector: 'Auto', subSector: 'Automotive - OEM', mc: 'Large Cap' },
  { symbol: 'MRF', yahooSymbol: 'MRF.NS', name: 'MRF Limited', sector: 'Auto', subSector: 'Tyres', mc: 'Mid Cap' },
  { symbol: 'APOLLOTYRE', yahooSymbol: 'APOLLOTYRE.NS', name: 'Apollo Tyres Limited', sector: 'Auto', subSector: 'Tyres', mc: 'Mid Cap' },
  { symbol: 'CEATLTD', yahooSymbol: 'CEATLTD.NS', name: 'CEAT Limited', sector: 'Auto', subSector: 'Tyres', mc: 'Small Cap' },

  // Capital Markets
  { symbol: 'BSE', yahooSymbol: 'BSE.NS', name: 'BSE Limited', sector: 'Capital Markets', subSector: 'Asset Mgmt & Broking', mc: 'Mid Cap' },
  { symbol: 'CDSL', yahooSymbol: 'CDSL.NS', name: 'Central Depository Services', sector: 'Capital Markets', subSector: 'Asset Mgmt & Broking', mc: 'Mid Cap' },
  { symbol: 'ANGELONE', yahooSymbol: 'ANGELONE.NS', name: 'Angel One Limited', sector: 'Capital Markets', subSector: 'Asset Mgmt & Broking', mc: 'Mid Cap' },
  { symbol: 'MCX', yahooSymbol: 'MCX.NS', name: 'Multi Commodity Exchange', sector: 'Capital Markets', subSector: 'Asset Mgmt & Broking', mc: 'Mid Cap' },

  // Chemicals
  { symbol: 'DEEPAKFERT', yahooSymbol: 'DEEPAKFERT.NS', name: 'Deepak Fertilisers', sector: 'Chemicals', subSector: 'Agri Inputs', mc: 'Small Cap' },
  { symbol: 'PIIND', yahooSymbol: 'PIIND.NS', name: 'PI Industries Limited', sector: 'Chemicals', subSector: 'Agri Inputs', mc: 'Mid Cap' },
  { symbol: 'COROMANDEL', yahooSymbol: 'COROMANDEL.NS', name: 'Coromandel International', sector: 'Chemicals', subSector: 'Agri Inputs', mc: 'Mid Cap' },
  { symbol: 'ACI', yahooSymbol: 'ACI.NS', name: 'Archean Chemical Ind', sector: 'Chemicals', subSector: 'Bulk Chemicals', mc: 'Small Cap' },
  { symbol: 'CHEMPLASTS', yahooSymbol: 'CHEMPLASTS.NS', name: 'Chemplast Sanmar Ltd', sector: 'Chemicals', subSector: 'Bulk Chemicals', mc: 'Small Cap' },
  { symbol: 'TATACHEM', yahooSymbol: 'TATACHEM.NS', name: 'Tata Chemicals Limited', sector: 'Chemicals', subSector: 'Bulk Chemicals', mc: 'Mid Cap' },
  { symbol: 'SUDARSCHEM', yahooSymbol: 'SUDARSCHEM.NS', name: 'Sudarshan Chemical Ind', sector: 'Chemicals', subSector: 'Dyes & Pigments', mc: 'Small Cap' },
  { symbol: 'BODALCHEM', yahooSymbol: 'BODALCHEM.NS', name: 'Bodal Chemicals Limited', sector: 'Chemicals', subSector: 'Dyes & Pigments', mc: 'Small Cap' },
  { symbol: 'HSCL', yahooSymbol: 'HSCL.NS', name: 'Himadri Speciality Chemical', sector: 'Chemicals', subSector: 'Specialty Chemicals', mc: 'Small Cap' },
  { symbol: 'SRF', yahooSymbol: 'SRF.NS', name: 'SRF Limited', sector: 'Chemicals', subSector: 'Specialty Chemicals', mc: 'Large Cap' },
  { symbol: 'NAVINFLUOR', yahooSymbol: 'NAVINFLUOR.NS', name: 'Navin Fluorine Intl', sector: 'Chemicals', subSector: 'Specialty Chemicals', mc: 'Mid Cap' },

  // Consumer Durables
  { symbol: 'DIXON', yahooSymbol: 'DIXON.NS', name: 'Dixon Technologies India', sector: 'Consumer Durables', subSector: 'Consumer Durables', mc: 'Mid Cap' },
  { symbol: 'HAVELLS', yahooSymbol: 'HAVELLS.NS', name: 'Havells India Limited', sector: 'Consumer Durables', subSector: 'Consumer Durables', mc: 'Large Cap' },
  { symbol: 'VOLTAS', yahooSymbol: 'VOLTAS.NS', name: 'Voltas Limited', sector: 'Consumer Durables', subSector: 'Consumer Durables', mc: 'Mid Cap' },

  // Consumption
  { symbol: 'UNITDSPR', yahooSymbol: 'UNITDSPR.NS', name: 'United Spirits Limited', sector: 'Consumption', subSector: 'Alcoholic Beverages', mc: 'Large Cap' },
  { symbol: 'RADICO', yahooSymbol: 'RADICO.NS', name: 'Radico Khaitan Limited', sector: 'Consumption', subSector: 'Alcoholic Beverages', mc: 'Mid Cap' },
  { symbol: 'RAYMOND', yahooSymbol: 'RAYMOND.NS', name: 'Raymond Limited', sector: 'Consumption', subSector: 'Apparel Manufacturing & Retail', mc: 'Small Cap' },
  { symbol: 'ABFRL', yahooSymbol: 'ABFRL.NS', name: 'Aditya Birla Fashion', sector: 'Consumption', subSector: 'Apparel Manufacturing & Retail', mc: 'Mid Cap' },
  { symbol: 'BLUEDART', yahooSymbol: 'BLUEDART.NS', name: 'Blue Dart Express', sector: 'Transportation & Logistics', subSector: 'Logistics', mc: 'Mid Cap' },
  { symbol: 'DELHIVERY', yahooSymbol: 'DELHIVERY.NS', name: 'Delhivery Limited', sector: 'Transportation & Logistics', subSector: 'Logistics', mc: 'Mid Cap' },
  { symbol: 'INDIGO', yahooSymbol: 'INDIGO.NS', name: 'InterGlobe Aviation Ltd', sector: 'Transportation & Logistics', subSector: 'Shipping / Port / Airlines', mc: 'Large Cap' },
  { symbol: 'GESHIP', yahooSymbol: 'GESHIP.NS', name: 'Great Eastern Shipping', sector: 'Transportation & Logistics', subSector: 'Shipping / Port / Airlines', mc: 'Small Cap' },
  { symbol: 'ETHOSLTD', yahooSymbol: 'ETHOSLTD.NS', name: 'Ethos Limited', sector: 'Consumption', subSector: 'Consumer Discretionary', mc: 'Small Cap' },
  { symbol: 'BATAINDIA', yahooSymbol: 'BATAINDIA.NS', name: 'Bata India Limited', sector: 'Consumption', subSector: 'Footwear & Leather', mc: 'Mid Cap' },
  { symbol: 'RELAXO', yahooSymbol: 'RELAXO.NS', name: 'Relaxo Footwears Ltd', sector: 'Consumption', subSector: 'Footwear & Leather', mc: 'Mid Cap' },
  { symbol: 'TITAN', yahooSymbol: 'TITAN.NS', name: 'Titan Company Limited', sector: 'Consumption', subSector: 'Jewelry', mc: 'Large Cap' },
  { symbol: 'KALYANKJIL', yahooSymbol: 'KALYANKJIL.NS', name: 'Kalyan Jewellers India', sector: 'Consumption', subSector: 'Jewelry', mc: 'Mid Cap' },
  { symbol: 'ASIANPAINT', yahooSymbol: 'ASIANPAINT.NS', name: 'Asian Paints Limited', sector: 'Consumption', subSector: 'Paints & Coatings', mc: 'Large Cap' },
  { symbol: 'BERGEPAINT', yahooSymbol: 'BERGEPAINT.NS', name: 'Berger Paints India', sector: 'Consumption', subSector: 'Paints & Coatings', mc: 'Mid Cap' },
  { symbol: 'JUBLFOOD', yahooSymbol: 'JUBLFOOD.NS', name: 'Jubilant FoodWorks', sector: 'Consumption', subSector: 'Restaurants & QSR', mc: 'Mid Cap' },
  { symbol: 'DEVYANI', yahooSymbol: 'DEVYANI.NS', name: 'Devyani International', sector: 'Consumption', subSector: 'Restaurants & QSR', mc: 'Mid Cap' },
  { symbol: 'STYLEBAAZA', yahooSymbol: 'STYLEBAAZA.NS', name: 'Baazar Style Retail Ltd', sector: 'Consumption', subSector: 'Retail', mc: 'Small Cap' },
  { symbol: 'TRENT', yahooSymbol: 'TRENT.NS', name: 'Trent Limited', sector: 'Consumption', subSector: 'Retail', mc: 'Large Cap' },
  { symbol: 'DMART', yahooSymbol: 'DMART.NS', name: 'Avenue Supermarts Ltd', sector: 'Consumption', subSector: 'Retail', mc: 'Large Cap' },
  { symbol: 'HINDUNILVR', yahooSymbol: 'HINDUNILVR.NS', name: 'Hindustan Unilever Ltd', sector: 'Consumption', subSector: 'Consumer Staples', mc: 'Large Cap' },
  { symbol: 'ITC', yahooSymbol: 'ITC.NS', name: 'ITC Limited', sector: 'Consumption', subSector: 'Consumer Staples', mc: 'Large Cap' },
  { symbol: 'ICIL', yahooSymbol: 'ICIL.NS', name: 'Indo Count Industries', sector: 'Consumption', subSector: 'Textile - Spinning', mc: 'Small Cap' },
  { symbol: 'VTL', yahooSymbol: 'VTL.NS', name: 'Vardhman Textiles Ltd', sector: 'Consumption', subSector: 'Textile - Spinning', mc: 'Small Cap' },
  { symbol: 'ALOKINDS', yahooSymbol: 'ALOKINDS.NS', name: 'Alok Industries Ltd', sector: 'Consumption', subSector: 'Textiles - Processing', mc: 'Small Cap' },
  { symbol: 'WELSPUNLIV', yahooSymbol: 'WELSPUNLIV.NS', name: 'Welspun Living Limited', sector: 'Consumption', subSector: 'Textiles & Apparel', mc: 'Small Cap' },
  { symbol: 'PAGEIND', yahooSymbol: 'PAGEIND.NS', name: 'Page Industries Limited', sector: 'Consumption', subSector: 'Textiles & Apparel', mc: 'Mid Cap' },

  // Core Housing
  { symbol: 'KAJARIACER', yahooSymbol: 'KAJARIACER.NS', name: 'Kajaria Ceramics Ltd', sector: 'Core Housing', subSector: 'Ceramic & Stone Products', mc: 'Mid Cap' },
  { symbol: 'CERA', yahooSymbol: 'CERA.NS', name: 'Cera Sanitaryware Ltd', sector: 'Core Housing', subSector: 'Ceramic & Stone Products', mc: 'Small Cap' },

  // Defence
  { symbol: 'DATAPATTNS', yahooSymbol: 'DATAPATTNS.NS', name: 'Data Patterns (India) Ltd', sector: 'Defence', subSector: 'Defense & Aerospace', mc: 'Small Cap' },
  { symbol: 'ROSSTECH', yahooSymbol: 'ROSSTECH.NS', name: 'Rossell Techsys Ltd', sector: 'Defence', subSector: 'Defense & Aerospace', mc: 'Small Cap' },
  { symbol: 'C2C', yahooSymbol: 'C2C.NS', name: 'C2C Advanced Systems Ltd', sector: 'Defence', subSector: 'Defense & Aerospace', mc: 'Small Cap' },
  { symbol: 'BEL', yahooSymbol: 'BEL.NS', name: 'Bharat Electronics Ltd', sector: 'Defence', subSector: 'Defense & Aerospace', mc: 'Large Cap' },
  { symbol: 'HAL', yahooSymbol: 'HAL.NS', name: 'Hindustan Aeronautics Ltd', sector: 'Defence', subSector: 'Defense & Aerospace', mc: 'Large Cap' },
  { symbol: 'MAZDOCK', yahooSymbol: 'MAZDOCK.NS', name: 'Mazagon Dock Shipbuilders', sector: 'Defence', subSector: 'Defense & Aerospace', mc: 'Mid Cap' },

  // Energy
  { symbol: 'ADVAIT', yahooSymbol: 'ADVAIT.NS', name: 'Advait Energy Transitions', sector: 'Energy', subSector: 'Cable', mc: 'Small Cap' },
  { symbol: 'KEI', yahooSymbol: 'KEI.NS', name: 'KEI Industries Limited', sector: 'Energy', subSector: 'Cable', mc: 'Mid Cap' },
  { symbol: 'CENTUM', yahooSymbol: 'CENTUM.NS', name: 'Centum Electronics Ltd', sector: 'Energy', subSector: 'Electrical Equipment', mc: 'Small Cap' },
  { symbol: 'VIKRAMSOLR', yahooSymbol: 'VIKRAMSOLR.NS', name: 'Vikram Solar Limited', sector: 'Energy', subSector: 'Electrical Equipment', mc: 'Small Cap' },
  { symbol: 'SIEMENS', yahooSymbol: 'SIEMENS.NS', name: 'Siemens Limited', sector: 'Energy', subSector: 'Heavy Electrical Equipment', mc: 'Large Cap' },
  { symbol: 'ABB', yahooSymbol: 'ABB.NS', name: 'ABB India Limited', sector: 'Energy', subSector: 'Heavy Electrical Equipment', mc: 'Large Cap' },
  { symbol: 'SOLARWORLD', yahooSymbol: 'SOLARWORLD.NS', name: 'SolarWorld Energy', sector: 'Energy', subSector: 'Power Generation', mc: 'Small Cap' },
  { symbol: 'NTPC', yahooSymbol: 'NTPC.NS', name: 'NTPC Limited', sector: 'Energy', subSector: 'Power Generation', mc: 'Large Cap' },
  { symbol: 'POWERGRID', yahooSymbol: 'POWERGRID.NS', name: 'Power Grid Corp of India', sector: 'Energy', subSector: 'Power Generation', mc: 'Large Cap' },

  // Financial Services
  { symbol: 'LICHSGFIN', yahooSymbol: 'LICHSGFIN.NS', name: 'LIC Housing Finance', sector: 'Financial Services', subSector: 'Finance - Housing', mc: 'Mid Cap' },
  { symbol: 'AAVAS', yahooSymbol: 'AAVAS.NS', name: 'Aavas Financiers Ltd', sector: 'Financial Services', subSector: 'Finance - Housing', mc: 'Small Cap' },
  { symbol: 'JIOFIN', yahooSymbol: 'JIOFIN.NS', name: 'Jio Financial Services', sector: 'Financial Services', subSector: 'Finance - Investment', mc: 'Large Cap' },
  { symbol: 'TFCILTD', yahooSymbol: 'TFCILTD.NS', name: 'Tourism Finance Corp', sector: 'Financial Services', subSector: 'Finance - Others', mc: 'Small Cap' },
  { symbol: 'SBILIFE', yahooSymbol: 'SBILIFE.NS', name: 'SBI Life Insurance Co', sector: 'Financial Services', subSector: 'Insurance', mc: 'Large Cap' },
  { symbol: 'HDFCLIFE', yahooSymbol: 'HDFCLIFE.NS', name: 'HDFC Life Insurance Co', sector: 'Financial Services', subSector: 'Insurance', mc: 'Large Cap' },
  { symbol: 'BAJFINANCE', yahooSymbol: 'BAJFINANCE.NS', name: 'Bajaj Finance Limited', sector: 'Financial Services', subSector: 'NBFCs', mc: 'Large Cap' },
  { symbol: 'CHOLAFIN', yahooSymbol: 'CHOLAFIN.NS', name: 'Cholamandalam Inv & Fin', sector: 'Financial Services', subSector: 'NBFCs', mc: 'Large Cap' },
  { symbol: 'HDFCBANK', yahooSymbol: 'HDFCBANK.NS', name: 'HDFC Bank Limited', sector: 'Financial Services', subSector: 'Private Banks', mc: 'Large Cap' },
  { symbol: 'ICICIBANK', yahooSymbol: 'ICICIBANK.NS', name: 'ICICI Bank Limited', sector: 'Financial Services', subSector: 'Private Banks', mc: 'Large Cap' },
  { symbol: 'SBIN', yahooSymbol: 'SBIN.NS', name: 'State Bank of India', sector: 'Financial Services', subSector: 'PSU Banks', mc: 'Large Cap' },
  { symbol: 'BANKBARODA', yahooSymbol: 'BANKBARODA.NS', name: 'Bank of Baroda', sector: 'Financial Services', subSector: 'PSU Banks', mc: 'Large Cap' },

  // FMCG
  { symbol: 'CUPID', yahooSymbol: 'CUPID.NS', name: 'Cupid Limited', sector: 'FMCG', subSector: 'Agri Commodities', mc: 'Small Cap' },
  { symbol: 'PATANJALI', yahooSymbol: 'PATANJALI.NS', name: 'Patanjali Foods Ltd', sector: 'FMCG', subSector: 'Agri Commodities', mc: 'Mid Cap' },
  { symbol: 'LTFOODS', yahooSymbol: 'LTFOODS.NS', name: 'LT Foods Limited', sector: 'FMCG', subSector: 'Agri Commodities', mc: 'Small Cap' },

  // Healthcare
  { symbol: 'POLYMED', yahooSymbol: 'POLYMED.NS', name: 'Poly Medicure Limited', sector: 'Healthcare', subSector: 'Healthcare Devices & Biotech', mc: 'Mid Cap' },
  { symbol: 'SYNGENE', yahooSymbol: 'SYNGENE.NS', name: 'Syngene International', sector: 'Healthcare', subSector: 'Healthcare Devices & Biotech', mc: 'Mid Cap' },
  { symbol: 'MAXHEALTH', yahooSymbol: 'MAXHEALTH.NS', name: 'Max Healthcare Institute', sector: 'Healthcare', subSector: 'Hospitals & Diagnostics', mc: 'Large Cap' },
  { symbol: 'APOLLOHOSP', yahooSymbol: 'APOLLOHOSP.NS', name: 'Apollo Hospitals Ent', sector: 'Healthcare', subSector: 'Hospitals & Diagnostics', mc: 'Large Cap' },

  // Infrastructure
  { symbol: 'ULTRACEMCO', yahooSymbol: 'ULTRACEMCO.NS', name: 'UltraTech Cement Ltd', sector: 'Infrastructure', subSector: 'Cement & Materials', mc: 'Large Cap' },
  { symbol: 'AMBUJACEM', yahooSymbol: 'AMBUJACEM.NS', name: 'Ambuja Cements Limited', sector: 'Infrastructure', subSector: 'Cement & Materials', mc: 'Large Cap' },
  { symbol: 'LT', yahooSymbol: 'LT.NS', name: 'Larsen & Toubro Limited', sector: 'Infrastructure', subSector: 'Infra & Construction', mc: 'Large Cap' },
  { symbol: 'NCC', yahooSymbol: 'NCC.NS', name: 'NCC Limited', sector: 'Infrastructure', subSector: 'Infra & Construction', mc: 'Small Cap' },

  // IT
  { symbol: 'FSL', yahooSymbol: 'FSL.NS', name: 'Firstsource Solutions', sector: 'IT', subSector: 'BPO Services', mc: 'Small Cap' },
  { symbol: 'ECLERX', yahooSymbol: 'ECLERX.NS', name: 'eClerx Services Limited', sector: 'IT', subSector: 'BPO Services', mc: 'Small Cap' },
  { symbol: 'NAUKRI', yahooSymbol: 'NAUKRI.NS', name: 'Info Edge (India) Ltd', sector: 'IT', subSector: 'Consumer Platforms', mc: 'Large Cap' },
  { symbol: 'ETERNAL', yahooSymbol: 'ETERNAL.NS', name: 'Eternal Limited (Zomato)', sector: 'IT', subSector: 'Consumer Platforms', mc: 'Large Cap' },
  { symbol: 'RATEGAIN', yahooSymbol: 'RATEGAIN.NS', name: 'RateGain Travel Technologies', sector: 'IT', subSector: 'IT Products & Platforms', mc: 'Small Cap' },
  { symbol: 'KPITTECH', yahooSymbol: 'KPITTECH.NS', name: 'KPIT Technologies Ltd', sector: 'IT', subSector: 'IT Products & Platforms', mc: 'Mid Cap' },
  { symbol: 'TCS', yahooSymbol: 'TCS.NS', name: 'Tata Consultancy Services', sector: 'IT', subSector: 'IT Services', mc: 'Large Cap' },
  { symbol: 'INFY', yahooSymbol: 'INFY.NS', name: 'Infosys Limited', sector: 'IT', subSector: 'IT Services', mc: 'Large Cap' },
  { symbol: 'AURIONPRO', yahooSymbol: 'AURIONPRO.NS', name: 'Aurionpro Solutions Ltd', sector: 'IT', subSector: 'IT Software', mc: 'Small Cap' },
  { symbol: 'SAKSOFT', yahooSymbol: 'SAKSOFT.NS', name: 'Saksoft Limited', sector: 'IT', subSector: 'IT Software', mc: 'Small Cap' },
  { symbol: 'PERSISTENT', yahooSymbol: 'PERSISTENT.NS', name: 'Persistent Systems Ltd', sector: 'IT', subSector: 'IT Software', mc: 'Mid Cap' },
  { symbol: 'COFORGE', yahooSymbol: 'COFORGE.NS', name: 'Coforge Limited', sector: 'IT', subSector: 'IT Software', mc: 'Mid Cap' },

  // Manufacturing
  { symbol: 'EXIDEIND', yahooSymbol: 'EXIDEIND.NS', name: 'Exide Industries Limited', sector: 'Manufacturing', subSector: 'Batteries', mc: 'Mid Cap' },
  { symbol: 'ARE&M', yahooSymbol: 'ARE&M.NS', name: 'Amara Raja Energy & Mob', sector: 'Manufacturing', subSector: 'Batteries', mc: 'Mid Cap' },
  { symbol: 'THERMAX', yahooSymbol: 'THERMAX.NS', name: 'Thermax Limited', sector: 'Manufacturing', subSector: 'Engineering - Construction', mc: 'Mid Cap' },
  { symbol: 'POLYCAB', yahooSymbol: 'POLYCAB.NS', name: 'Polycab India Limited', sector: 'Manufacturing', subSector: 'Engineering - Industrial Equipments', mc: 'Mid Cap' },
  { symbol: 'CUMMINSIND', yahooSymbol: 'CUMMINSIND.NS', name: 'Cummins India Limited', sector: 'Manufacturing', subSector: 'Engineering - Industrial Equipments', mc: 'Large Cap' },
  { symbol: 'GREAVESCOT', yahooSymbol: 'GREAVESCOT.NS', name: 'Greaves Cotton Limited', sector: 'Manufacturing', subSector: 'Industrial - Pumps/Engines', mc: 'Small Cap' },
  { symbol: 'KIRLOSBROS', yahooSymbol: 'KIRLOSBROS.NS', name: 'Kirloskar Brothers Ltd', sector: 'Manufacturing', subSector: 'Industrial - Pumps/Engines', mc: 'Small Cap' },
  { symbol: 'APCOTEXIND', yahooSymbol: 'APCOTEXIND.NS', name: 'Apcotex Industries Ltd', sector: 'Manufacturing', subSector: 'Industrials', mc: 'Small Cap' },
  { symbol: 'STALLION', yahooSymbol: 'STALLION.NS', name: 'Stallion India Fluorochem', sector: 'Manufacturing', subSector: 'Industrials', mc: 'Small Cap' },
  { symbol: 'EPL', yahooSymbol: 'EPL.NS', name: 'EPL Limited', sector: 'Manufacturing', subSector: 'Packaging', mc: 'Small Cap' },
  { symbol: 'UFLEX', yahooSymbol: 'UFLEX.NS', name: 'Uflex Limited', sector: 'Manufacturing', subSector: 'Packaging', mc: 'Small Cap' },
  { symbol: 'ASTRAL', yahooSymbol: 'ASTRAL.NS', name: 'Astral Limited', sector: 'Manufacturing', subSector: 'Plastic Products', mc: 'Mid Cap' },
  { symbol: 'SUPREMEIND', yahooSymbol: 'SUPREMEIND.NS', name: 'Supreme Industries Ltd', sector: 'Manufacturing', subSector: 'Plastic Products', mc: 'Mid Cap' },

  // Media
  { symbol: 'PVRINOX', yahooSymbol: 'PVRINOX.NS', name: 'PVR INOX Limited', sector: 'Media', subSector: 'Media & Entertainment', mc: 'Small Cap' },
  { symbol: 'SAREGAMA', yahooSymbol: 'SAREGAMA.NS', name: 'Saregama India Limited', sector: 'Media', subSector: 'Media & Entertainment', mc: 'Small Cap' },
  { symbol: 'DBCORP', yahooSymbol: 'DBCORP.NS', name: 'D.B. Corp Limited', sector: 'Media', subSector: 'Publishing & Print', mc: 'Small Cap' },
  { symbol: 'SUNTV', yahooSymbol: 'SUNTV.NS', name: 'Sun TV Network Limited', sector: 'Media', subSector: 'TV & Broadcasting', mc: 'Mid Cap' },

  // Metal
  { symbol: 'RATNAVEER', yahooSymbol: 'RATNAVEER.NS', name: 'Ratnaveer Precision Eng', sector: 'Metal', subSector: 'Ferrous Metals', mc: 'Small Cap' },
  { symbol: 'TATASTEEL', yahooSymbol: 'TATASTEEL.NS', name: 'Tata Steel Limited', sector: 'Metal', subSector: 'Ferrous Metals', mc: 'Large Cap' },
  { symbol: 'JSWSTEEL', yahooSymbol: 'JSWSTEEL.NS', name: 'JSW Steel Limited', sector: 'Metal', subSector: 'Ferrous Metals', mc: 'Large Cap' },
  { symbol: 'BHARATFORG', yahooSymbol: 'BHARATFORG.NS', name: 'Bharat Forge Limited', sector: 'Metal', subSector: 'Metal Products', mc: 'Mid Cap' },
  { symbol: 'APLAPOLLO', yahooSymbol: 'APLAPOLLO.NS', name: 'APL Apollo Tubes Ltd', sector: 'Metal', subSector: 'Metal Products', mc: 'Mid Cap' },
  { symbol: 'HINDALCO', yahooSymbol: 'HINDALCO.NS', name: 'Hindalco Industries Ltd', sector: 'Metal', subSector: 'Non-Ferrous Metals', mc: 'Large Cap' },
  { symbol: 'NATIONALUM', yahooSymbol: 'NATIONALUM.NS', name: 'National Aluminium Co', sector: 'Metal', subSector: 'Non-Ferrous Metals', mc: 'Mid Cap' },

  // Oil & Gas
  { symbol: 'RELIANCE', yahooSymbol: 'RELIANCE.NS', name: 'Reliance Industries Ltd', sector: 'Oil & Gas', subSector: 'Oil & Gas', mc: 'Large Cap' },
  { symbol: 'HINDOILEXP', yahooSymbol: 'HINDOILEXP.NS', name: 'Hindustan Oil Exploration', sector: 'Oil & Gas', subSector: 'Oil & Gas', mc: 'Small Cap' },
  { symbol: 'ONGC', yahooSymbol: 'ONGC.NS', name: 'Oil & Natural Gas Corp', sector: 'Oil & Gas', subSector: 'Oil & Gas', mc: 'Large Cap' },

  // Pharma
  { symbol: 'AARTIDRUGS', yahooSymbol: 'AARTIDRUGS.NS', name: 'Aarti Drugs Limited', sector: 'Pharma', subSector: 'Pharmaceuticals - APIs', mc: 'Small Cap' },
  { symbol: 'DIVISLAB', yahooSymbol: 'DIVISLAB.NS', name: "Divi's Laboratories Ltd", sector: 'Pharma', subSector: 'Pharmaceuticals - APIs', mc: 'Large Cap' },
  { symbol: 'SUNPHARMA', yahooSymbol: 'SUNPHARMA.NS', name: 'Sun Pharmaceutical Ind', sector: 'Pharma', subSector: 'Pharmaceuticals - Large & Mid', mc: 'Large Cap' },
  { symbol: 'CIPLA', yahooSymbol: 'CIPLA.NS', name: 'Cipla Limited', sector: 'Pharma', subSector: 'Pharmaceuticals - Large & Mid', mc: 'Large Cap' },
  { symbol: 'DRREDDY', yahooSymbol: 'DRREDDY.NS', name: "Dr. Reddy's Laboratories", sector: 'Pharma', subSector: 'Pharmaceuticals - Large & Mid', mc: 'Large Cap' },
  { symbol: 'MARKSANS', yahooSymbol: 'MARKSANS.NS', name: 'Marksans Pharma Limited', sector: 'Pharma', subSector: 'Pharmaceuticals - Small', mc: 'Small Cap' },
  { symbol: 'NEULANDLAB', yahooSymbol: 'NEULANDLAB.NS', name: 'Neuland Laboratories', sector: 'Pharma', subSector: 'Pharmaceuticals - Small', mc: 'Small Cap' },

  // Railways PSU
  { symbol: 'RVNL', yahooSymbol: 'RVNL.NS', name: 'Rail Vikas Nigam Ltd', sector: 'Railways PSU', subSector: 'Railways', mc: 'Mid Cap' },
  { symbol: 'IRCTC', yahooSymbol: 'IRCTC.NS', name: 'Indian Railway Catering', sector: 'Railways PSU', subSector: 'Railways', mc: 'Mid Cap' },
  { symbol: 'IRFC', yahooSymbol: 'IRFC.NS', name: 'Indian Railway Finance', sector: 'Railways PSU', subSector: 'Railways', mc: 'Large Cap' },

  // Realty
  { symbol: 'DLF', yahooSymbol: 'DLF.NS', name: 'DLF Limited', sector: 'Realty', subSector: 'Real Estate', mc: 'Large Cap' },
  { symbol: 'LODHA', yahooSymbol: 'LODHA.NS', name: 'Macrotech Developers', sector: 'Realty', subSector: 'Real Estate', mc: 'Large Cap' },
  { symbol: 'OBEROIRLTY', yahooSymbol: 'OBEROIRLTY.NS', name: 'Oberoi Realty Limited', sector: 'Realty', subSector: 'Real Estate', mc: 'Mid Cap' },

  // Services
  { symbol: 'QUESS', yahooSymbol: 'QUESS.NS', name: 'Quess Corp Limited', sector: 'Services', subSector: 'HR & Staffing', mc: 'Small Cap' },
  { symbol: 'TEAMLEASE', yahooSymbol: 'TEAMLEASE.NS', name: 'TeamLease Services Ltd', sector: 'Services', subSector: 'HR & Staffing', mc: 'Small Cap' },
  { symbol: 'APTECHT', yahooSymbol: 'APTECHT.NS', name: 'Aptech Limited', sector: 'Services', subSector: 'EdTech', mc: 'Small Cap' },
  { symbol: 'MPSLTD', yahooSymbol: 'MPSLTD.NS', name: 'MPS Limited', sector: 'Services', subSector: 'EdTech', mc: 'Small Cap' },
  { symbol: 'BBOX', yahooSymbol: 'BBOX.NS', name: 'Black Box Limited', sector: 'Services', subSector: 'Telecom', mc: 'Small Cap' },
  { symbol: 'BHARTIARTL', yahooSymbol: 'BHARTIARTL.NS', name: 'Bharti Airtel Limited', sector: 'Services', subSector: 'Telecom', mc: 'Large Cap' },
  { symbol: 'REDINGTON', yahooSymbol: 'REDINGTON.NS', name: 'Redington Limited', sector: 'Services', subSector: 'Trading', mc: 'Mid Cap' },
  { symbol: 'MMTC', yahooSymbol: 'MMTC.NS', name: 'MMTC Limited', sector: 'Services', subSector: 'Trading', mc: 'Small Cap' },
  { symbol: 'JUSTDIAL', yahooSymbol: 'JUSTDIAL.NS', name: 'Just Dial Limited', sector: 'Services', subSector: 'Diversified / Others', mc: 'Small Cap' },

  // Tourism
  { symbol: 'THOMASCOOK', yahooSymbol: 'THOMASCOOK.NS', name: 'Thomas Cook (India) Ltd', sector: 'Tourism', subSector: 'Hotels & Resorts', mc: 'Small Cap' },
  { symbol: 'INDHOTEL', yahooSymbol: 'INDHOTEL.NS', name: 'Indian Hotels Co Ltd', sector: 'Tourism', subSector: 'Hotels & Resorts', mc: 'Large Cap' },
  { symbol: 'EIHOTEL', yahooSymbol: 'EIHOTEL.NS', name: 'EIH Limited', sector: 'Tourism', subSector: 'Hotels & Resorts', mc: 'Small Cap' },
];
