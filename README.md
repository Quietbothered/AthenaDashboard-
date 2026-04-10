# Security & Quality Dashboard (Athena + React)

This project is a custom, full-stack dashboard designed to replace Amazon QuickSight. It visualizes security and code quality metrics (SonarQube and Snyk) by querying an AWS Athena data lake directly from a custom backend.

## Architecture Overview

The application uses a unified full-stack architecture:
1. **Frontend (React):** Renders the dashboard UI, charts, and tables.
2. **Backend (Express):** Serves as an API gateway to AWS Athena, securely handling AWS credentials and query execution.
3. **Data Layer (AWS Athena & S3):** The backend executes SQL queries against Athena, which reads Parquet files from an S3 golden layer (populated by Glue ETL jobs).

## Tech Stack

* **Frontend:** React 19, Vite, Tailwind CSS, Recharts (for data visualization), TanStack Query (for data fetching and caching).
* **Backend:** Node.js, Express, AWS SDK for JavaScript v3 (`@aws-sdk/client-athena`).
* **Language:** TypeScript.

## Key Components

### 1. Backend (`/server.ts`)
The Express server acts as the bridge between the React frontend and AWS Athena.
* **API Routes:** Exposes endpoints like `/api/sonar/severity-trend` and `/api/snyk/top-packages`.
* **Athena Integration:** Uses the `@aws-sdk/client-athena` to start queries, poll for completion, and parse the results into JSON arrays.
* **Mock Data Fallback:** If AWS credentials are not provided in the environment, the server automatically falls back to returning mock data. This ensures the dashboard UI can be developed and tested without live AWS access.
* **Vite Middleware:** In development, it uses Vite's middleware to serve the React app. In production, it serves the static files from the `dist/` directory.

### 2. Frontend Dashboard (`/src/components/Dashboard.tsx`)
The main user interface of the application.
* **Styling:** Uses Tailwind CSS to match a dark-themed, high-contrast aesthetic.
* **Data Fetching:** Uses `@tanstack/react-query` to fetch data from the Express backend. Queries are cached for 5 minutes (`staleTime: 5 * 60 * 1000`) to minimize expensive and redundant Athena queries.
* **Visualizations:** Uses `recharts` to render Bar Charts, Stacked Bar Charts, and Pie Charts.

### 3. Application Entry (`/src/App.tsx` & `/src/main.tsx`)
Sets up the React Query client and renders the main Dashboard component.

## Configuration & Environment Variables

To connect the dashboard to your live AWS environment, you need to configure the following environment variables (e.g., via the Secrets panel in AI Studio or a `.env` file locally):

* `AWS_ACCESS_KEY_ID`: Your AWS IAM access key.
* `AWS_SECRET_ACCESS_KEY`: Your AWS IAM secret key.
* `AWS_REGION`: The AWS region where Athena is hosted (defaults to `ap-south-1`).
* `ATHENA_OUTPUT_LOCATION`: The S3 bucket path where Athena stores query results (e.g., `s3://your-athena-results-bucket/staging/`).
* `GLUE_DATABASE_NAME`: The name of your AWS Glue database containing the Sonar and Snyk tables (e.g., `your_glue_database`).

*Note: If `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` are missing, the app will run in "Mock Mode".*

## Available Scripts

* `npm run dev`: Starts the full-stack application (Express server + Vite frontend) using `tsx`.
* `npm run build`: Compiles TypeScript and builds the React frontend for production.
* `npm run preview`: Previews the production build.
