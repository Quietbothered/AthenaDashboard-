import express from 'express';
import { createServer as createViteServer } from 'vite';
import { AthenaClient, StartQueryExecutionCommand, GetQueryExecutionCommand, GetQueryResultsCommand } from "@aws-sdk/client-athena";
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = 3000;

// Initialize Athena Client
// It will use AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, and AWS_REGION from environment variables
const athenaClient = new AthenaClient({ 
  region: process.env.AWS_REGION || 'ap-south-1' 
});

const ATHENA_OUTPUT_LOCATION = process.env.ATHENA_OUTPUT_LOCATION || "s3://your-athena-results-bucket/staging/";
const GLUE_DATABASE_NAME = process.env.GLUE_DATABASE_NAME || "your_glue_database";

// Helper function to run Athena query and wait for results
async function runAthenaQuery(sql: string) {
  // If no AWS credentials are provided, return mock data immediately
  if (!process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY) {
    console.log("No AWS credentials found. Returning mock data for query:", sql.substring(0, 50) + "...");
    return getMockDataForQuery(sql);
  }

  try {
    const startCommand = new StartQueryExecutionCommand({
      QueryString: sql,
      QueryExecutionContext: { Database: GLUE_DATABASE_NAME },
      ResultConfiguration: { OutputLocation: ATHENA_OUTPUT_LOCATION },
    });

    const startResponse = await athenaClient.send(startCommand);
    const queryExecutionId = startResponse.QueryExecutionId;

    if (!queryExecutionId) throw new Error("Failed to start query");

    // Poll for completion
    let status = "QUEUED";
    while (status === "QUEUED" || status === "RUNNING") {
      const statusCommand = new GetQueryExecutionCommand({ QueryExecutionId: queryExecutionId });
      const statusResponse = await athenaClient.send(statusCommand);
      status = statusResponse.QueryExecution?.Status?.State || "FAILED";
      
      if (status === "FAILED" || status === "CANCELLED") {
        throw new Error(`Query failed or was cancelled: ${statusResponse.QueryExecution?.Status?.StateChangeReason}`);
      }
      
      if (status !== "SUCCEEDED") {
        await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1 second before polling again
      }
    }

    // Get results
    const resultsCommand = new GetQueryResultsCommand({ QueryExecutionId: queryExecutionId });
    const resultsResponse = await athenaClient.send(resultsCommand);
    
    return parseAthenaResults(resultsResponse.ResultSet);
  } catch (error) {
    console.error("Athena Query Error:", error);
    throw error;
  }
}

// Helper to parse Athena ResultSet into an array of objects
function parseAthenaResults(resultSet: any) {
  if (!resultSet || !resultSet.Rows || resultSet.Rows.length === 0) return [];

  const columns = resultSet.ResultSetMetadata.ColumnInfo.map((col: any) => col.Name);
  const rows = resultSet.Rows.slice(1); // Skip header row

  return rows.map((row: any) => {
    const rowData: any = {};
    row.Data.forEach((data: any, index: number) => {
      // Basic type conversion based on common Athena types
      let val = data.VarCharValue;
      if (val && !isNaN(Number(val)) && resultSet.ResultSetMetadata.ColumnInfo[index].Type !== 'varchar') {
        val = Number(val);
      }
      rowData[columns[index]] = val;
    });
    return rowData;
  });
}

// Mock data provider to ensure the dashboard works without AWS credentials
function getMockDataForQuery(sql: string) {
  if (sql.includes("sonar_golden") && sql.includes("GROUP BY DATE(scan_date), severity")) {
    return [
      { scan_date: "2024-09-15", severity: "critical", issue_count: 10 },
      { scan_date: "2024-09-15", severity: "major", issue_count: 40 },
      { scan_date: "2024-09-15", severity: "minor", issue_count: 20 },
      { scan_date: "2024-09-30", severity: "critical", issue_count: 15 },
      { scan_date: "2024-09-30", severity: "major", issue_count: 35 },
      { scan_date: "2024-09-30", severity: "minor", issue_count: 25 },
      { scan_date: "2024-10-14", severity: "critical", issue_count: 5 },
      { scan_date: "2024-10-14", severity: "major", issue_count: 25 },
      { scan_date: "2024-10-14", severity: "minor", issue_count: 15 },
    ];
  }
  if (sql.includes("sonar_golden") && sql.includes("GROUP BY file")) {
    return [
      { file: "ProductController.java", issue_count: 19, total_debt_minutes: 120 },
      { file: "Product.java", issue_count: 19, total_debt_minutes: 90 },
      { file: "CategoryService.java", issue_count: 19, total_debt_minutes: 150 },
      { file: "ExternalSyncJob.java", issue_count: 17, total_debt_minutes: 80 },
      { file: "PdfExportService.java", issue_count: 15, total_debt_minutes: 60 },
      { file: "ProductCatalogService.java", issue_count: 15, total_debt_minutes: 110 },
    ];
  }
  if (sql.includes("snyk_golden") && sql.includes("GROUP BY DATE(scan_date), severity")) {
    return [
      { scan_date: "2024-09-15", severity: "critical", issue_count: 15 },
      { scan_date: "2024-09-15", severity: "high", issue_count: 45 },
      { scan_date: "2024-09-15", severity: "medium", issue_count: 30 },
      { scan_date: "2024-09-15", severity: "low", issue_count: 10 },
      { scan_date: "2024-09-30", severity: "critical", issue_count: 20 },
      { scan_date: "2024-09-30", severity: "high", issue_count: 50 },
      { scan_date: "2024-09-30", severity: "medium", issue_count: 35 },
      { scan_date: "2024-09-30", severity: "low", issue_count: 12 },
      { scan_date: "2024-10-14", severity: "critical", issue_count: 10 },
      { scan_date: "2024-10-14", severity: "high", issue_count: 30 },
      { scan_date: "2024-10-14", severity: "medium", issue_count: 25 },
      { scan_date: "2024-10-14", severity: "low", issue_count: 8 },
    ];
  }
  if (sql.includes("snyk_golden") && sql.includes("GROUP BY package")) {
    return [
      { package: "axios", issue_count: 28, max_cvss: 9.1, fixable_count: 28 },
      { package: "lodash", issue_count: 18, max_cvss: 7.5, fixable_count: 18 },
      { package: "request", issue_count: 15, max_cvss: 6.5, fixable_count: 0 },
      { package: "json5", issue_count: 14, max_cvss: 7.8, fixable_count: 14 },
      { package: "vm2", issue_count: 13, max_cvss: 10.0, fixable_count: 13 },
      { package: "proprietary-sdk", issue_count: 13, max_cvss: 8.1, fixable_count: 0 },
    ];
  }
  if (sql.includes("kpis")) {
    return [{
      total_issues: 600,
      critical_blockers: 66,
      snyk_cvss_avg: 7.7,
      fixable_snyk_pct: 78,
      tech_debt_hrs: 168,
      reopened_sonar: 50
    }];
  }
  if (sql.includes("snyk_exploit_maturity")) {
    return [
      { maturity: "Mature", count: 99 },
      { maturity: "Proof-of-concept", count: 73 },
      { maturity: "No known", count: 128 },
    ];
  }
  if (sql.includes("sonar_severity_pie")) {
    return [
      { severity: "Critical", count: 30 },
      { severity: "Major", count: 167 },
      { severity: "Minor", count: 82 },
      { severity: "Info", count: 21 },
    ];
  }
  if (sql.includes("tech_debt_by_type")) {
    return [
      { type: "Vulnerability", hours: 80 },
      { type: "Code Smell", hours: 60 },
      { type: "Bug", hours: 28 },
    ];
  }
  if (sql.includes("snyk_status_breakdown")) {
    return [
      { severity: "critical", count: 36, mature_exploit: 36, has_fix: 28 },
      { severity: "high", count: 166, mature_exploit: 63, has_fix: 131 },
      { severity: "medium", count: 86, mature_exploit: 0, has_fix: 68 },
      { severity: "low", count: 12, mature_exploit: 0, has_fix: 8 },
    ];
  }
  if (sql.includes("sonar_resolution_status")) {
    return [
      { status: "OPEN", count: 197, pct: 65.7, debt_hrs: 110 },
      { status: "REOPENED", count: 50, pct: 16.7, debt_hrs: 28 },
      { status: "CONFIRMED", count: 53, pct: 17.7, debt_hrs: 30 },
    ];
  }
  
  return [];
}

// API Routes
app.get("/api/kpis", async (req, res) => {
  try {
    // In a real scenario, this might be multiple queries or a single aggregated view
    const sql = `SELECT * FROM ${GLUE_DATABASE_NAME}.kpis LIMIT 1`;
    const data = await runAthenaQuery(sql);
    res.json(data[0] || getMockDataForQuery("kpis")[0]);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch KPIs" });
  }
});

app.get("/api/sonar/severity-trend", async (req, res) => {
  const sql = `
    SELECT DATE(scan_date) AS scan_date, severity, COUNT(*) AS issue_count
    FROM ${GLUE_DATABASE_NAME}.sonar_golden
    GROUP BY DATE(scan_date), severity
    ORDER BY scan_date
  `;
  try {
    const data = await runAthenaQuery(sql);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch Sonar severity trend" });
  }
});

app.get("/api/sonar/hotspot-files", async (req, res) => {
  const sql = `
    SELECT file, COUNT(*) AS issue_count, SUM(debt_minutes) AS total_debt_minutes
    FROM ${GLUE_DATABASE_NAME}.sonar_golden
    GROUP BY file
    ORDER BY issue_count DESC
    LIMIT 10
  `;
  try {
    const data = await runAthenaQuery(sql);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch Sonar hotspot files" });
  }
});

app.get("/api/snyk/severity-trend", async (req, res) => {
  const sql = `
    SELECT DATE(scan_date) AS scan_date, severity, COUNT(*) AS issue_count
    FROM ${GLUE_DATABASE_NAME}.snyk_golden
    GROUP BY DATE(scan_date), severity
    ORDER BY scan_date
  `;
  try {
    const data = await runAthenaQuery(sql);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch Snyk severity trend" });
  }
});

app.get("/api/snyk/top-packages", async (req, res) => {
  const sql = `
    SELECT package, COUNT(*) AS issue_count, MAX(cvss_score) AS max_cvss, SUM(CASE WHEN fixed_in IS NOT NULL THEN 1 ELSE 0 END) AS fixable_count
    FROM ${GLUE_DATABASE_NAME}.snyk_golden
    GROUP BY package
    ORDER BY issue_count DESC
    LIMIT 10
  `;
  try {
    const data = await runAthenaQuery(sql);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch Snyk top packages" });
  }
});

// Additional routes for the rest of the dashboard
app.get("/api/snyk/exploit-maturity", async (req, res) => {
  const sql = `SELECT maturity, COUNT(*) as count FROM ${GLUE_DATABASE_NAME}.snyk_exploit_maturity GROUP BY maturity`;
  try {
    const data = await runAthenaQuery(sql);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch Snyk exploit maturity" });
  }
});

app.get("/api/sonar/severity-pie", async (req, res) => {
  const sql = `SELECT severity, COUNT(*) as count FROM ${GLUE_DATABASE_NAME}.sonar_severity_pie GROUP BY severity`;
  try {
    const data = await runAthenaQuery(sql);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch Sonar severity pie" });
  }
});

app.get("/api/sonar/tech-debt-by-type", async (req, res) => {
  const sql = `SELECT type, SUM(debt_hours) as hours FROM ${GLUE_DATABASE_NAME}.tech_debt_by_type GROUP BY type`;
  try {
    const data = await runAthenaQuery(sql);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch tech debt by type" });
  }
});

app.get("/api/snyk/status-breakdown", async (req, res) => {
  const sql = `SELECT severity, count, mature_exploit, has_fix FROM ${GLUE_DATABASE_NAME}.snyk_status_breakdown`;
  try {
    const data = await runAthenaQuery(sql);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch Snyk status breakdown" });
  }
});

app.get("/api/sonar/resolution-status", async (req, res) => {
  const sql = `SELECT status, count, pct, debt_hrs FROM ${GLUE_DATABASE_NAME}.sonar_resolution_status`;
  try {
    const data = await runAthenaQuery(sql);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch Sonar resolution status" });
  }
});


// Vite middleware for development
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
