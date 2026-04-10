import { useQuery } from '@tanstack/react-query';
import { 
  BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, 
  PieChart, Pie, Cell, CartesianGrid 
} from 'recharts';
import { cn } from '../lib/utils';

// Colors based on the image
const COLORS = {
  critical: '#E24B4A',
  high: '#E24B4A', // Snyk high is also red
  major: '#E24B4A',
  medium: '#D97736',
  minor: '#D97736',
  low: '#3B82F6',
  info: '#3B82F6',
  bug: '#E24B4A',
  vulnerability: '#3B82F6',
  codeSmell: '#D97736',
  mature: '#E24B4A',
  poc: '#D97736',
  noKnown: '#4B5563',
};

const fetcher = (url: string) => fetch(url).then((res) => res.json());

function Card({ children, className, title, subtitle }: { children: React.ReactNode, className?: string, title?: string, subtitle?: string }) {
  return (
    <div className={cn("bg-[#252525] rounded-lg p-4 border border-gray-800 flex flex-col", className)}>
      {(title || subtitle) && (
        <div className="mb-4">
          {title && <h3 className="text-gray-200 font-medium text-sm">{title}</h3>}
          {subtitle && <p className="text-gray-400 text-xs mt-1">{subtitle}</p>}
        </div>
      )}
      <div className="flex-1 min-h-0">
        {children}
      </div>
    </div>
  );
}

function KPICard({ title, value, subtitle, subValue, subColor = "text-gray-400" }: any) {
  return (
    <Card className="justify-center">
      <h3 className="text-gray-400 text-xs font-medium mb-1">{title}</h3>
      <div className="text-2xl font-bold text-white mb-2">{value}</div>
      {subtitle && (
        <div className={cn("text-xs", subColor)}>
          {subValue} {subtitle}
        </div>
      )}
    </Card>
  );
}

export default function Dashboard() {
  const { data: kpis } = useQuery({ queryKey: ['kpis'], queryFn: () => fetcher('/api/kpis') });
  const { data: snykTrend } = useQuery({ queryKey: ['snykTrend'], queryFn: () => fetcher('/api/snyk/severity-trend') });
  const { data: sonarTrend } = useQuery({ queryKey: ['sonarTrend'], queryFn: () => fetcher('/api/sonar/severity-trend') });
  const { data: snykMaturity } = useQuery({ queryKey: ['snykMaturity'], queryFn: () => fetcher('/api/snyk/exploit-maturity') });
  const { data: sonarSeverityPie } = useQuery({ queryKey: ['sonarSeverityPie'], queryFn: () => fetcher('/api/sonar/severity-pie') });
  const { data: techDebt } = useQuery({ queryKey: ['techDebt'], queryFn: () => fetcher('/api/sonar/tech-debt-by-type') });
  const { data: snykPackages } = useQuery({ queryKey: ['snykPackages'], queryFn: () => fetcher('/api/snyk/top-packages') });
  const { data: sonarHotspots } = useQuery({ queryKey: ['sonarHotspots'], queryFn: () => fetcher('/api/sonar/hotspot-files') });
  const { data: snykStatus } = useQuery({ queryKey: ['snykStatus'], queryFn: () => fetcher('/api/snyk/status-breakdown') });
  const { data: sonarResolution } = useQuery({ queryKey: ['sonarResolution'], queryFn: () => fetcher('/api/sonar/resolution-status') });

  // Transform trend data for stacked bar charts
  const processTrendData = (data: any[]) => {
    if (!data) return [];
    const grouped = data.reduce((acc, curr) => {
      if (!acc[curr.scan_date]) acc[curr.scan_date] = { scan_date: curr.scan_date };
      acc[curr.scan_date][curr.severity] = curr.issue_count;
      return acc;
    }, {});
    return Object.values(grouped);
  };

  const snykTrendProcessed = processTrendData(snykTrend);
  const sonarTrendProcessed = processTrendData(sonarTrend);

  return (
    <div className="min-h-screen bg-[#1a1a1a] text-gray-200 p-6 font-sans">
      <div className="max-w-[1600px] mx-auto space-y-4">
        
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-xl font-semibold text-white">Security & Quality Dashboard</h1>
            <p className="text-sm text-gray-400">Sep 15 - Oct 14 2024</p>
          </div>
          <div className="text-sm text-gray-400">
            Last refresh: Oct 14 08:30 UTC
          </div>
        </div>

        {/* KPIs Row */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <KPICard 
            title="Total issues (all)" 
            value={kpis?.total_issues || '-'} 
            subtitle="300 Snyk · 300 Sonar" 
          />
          <KPICard 
            title="Critical / blockers" 
            value={kpis?.critical_blockers || '-'} 
            subValue="66" 
            subtitle="36 Snyk · 30 Sonar" 
            subColor="text-red-400"
          />
          <KPICard 
            title="Snyk CVSS avg" 
            value={kpis?.snyk_cvss_avg || '-'} 
            subtitle="High risk avg score" 
            subColor="text-red-400"
          />
          <KPICard 
            title="Fixable (Snyk)" 
            value={`${kpis?.fixable_snyk_pct || '-'}%`} 
            subtitle="235 of 300 have fix" 
            subColor="text-green-400"
          />
          <KPICard 
            title="Tech debt (Sonar)" 
            value={`${kpis?.tech_debt_hrs || '-'}h`} 
            subtitle="+1.5h vs Sep 15" 
            subColor="text-red-400"
          />
          <KPICard 
            title="Reopened (Sonar)" 
            value={kpis?.reopened_sonar || '-'} 
            subtitle="16.7% re-surfaced" 
            subColor="text-orange-400"
          />
        </div>

        {/* Trends Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 h-[300px]">
          <Card title="Snyk — severity trend over time" subtitle="Vulnerability & license issues per scan">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={snykTrendProcessed} margin={{ top: 20, right: 0, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} />
                <XAxis dataKey="scan_date" stroke="#666" tick={{ fill: '#888', fontSize: 12 }} />
                <YAxis stroke="#666" tick={{ fill: '#888', fontSize: 12 }} />
                <Tooltip contentStyle={{ backgroundColor: '#252525', borderColor: '#444' }} />
                <Legend iconType="square" wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="critical" stackId="a" fill={COLORS.critical} name="Critical" />
                <Bar dataKey="high" stackId="a" fill={COLORS.high} name="High" />
                <Bar dataKey="medium" stackId="a" fill={COLORS.medium} name="Medium" />
                <Bar dataKey="low" stackId="a" fill={COLORS.low} name="Low" />
              </BarChart>
            </ResponsiveContainer>
          </Card>
          <Card title="SonarQube — issue type trend" subtitle="Bugs, vulnerabilities and code smells per scan">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sonarTrendProcessed} margin={{ top: 20, right: 0, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} />
                <XAxis dataKey="scan_date" stroke="#666" tick={{ fill: '#888', fontSize: 12 }} />
                <YAxis stroke="#666" tick={{ fill: '#888', fontSize: 12 }} />
                <Tooltip contentStyle={{ backgroundColor: '#252525', borderColor: '#444' }} />
                <Legend iconType="square" wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="critical" stackId="a" fill={COLORS.bug} name="Bug" />
                <Bar dataKey="major" stackId="a" fill={COLORS.vulnerability} name="Vulnerability" />
                <Bar dataKey="minor" stackId="a" fill={COLORS.codeSmell} name="Code smell" />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </div>

        {/* Pies and Horizontal Bar Row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 h-[300px]">
          <Card title="Snyk — exploit maturity" subtitle="250 vulnerability issues">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={snykMaturity} innerRadius={60} outerRadius={80} paddingAngle={2} dataKey="count">
                  {snykMaturity?.map((entry: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={entry.maturity === 'Mature' ? COLORS.mature : entry.maturity === 'Proof-of-concept' ? COLORS.poc : COLORS.noKnown} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: '#252525', borderColor: '#444' }} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </Card>
          <Card title="SonarQube — severity" subtitle="All 300 issues combined">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={sonarSeverityPie} innerRadius={60} outerRadius={80} paddingAngle={2} dataKey="count">
                  {sonarSeverityPie?.map((entry: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={entry.severity === 'Critical' ? COLORS.critical : entry.severity === 'Major' ? COLORS.major : entry.severity === 'Minor' ? COLORS.minor : COLORS.info} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: '#252525', borderColor: '#444' }} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </Card>
          <Card title="Tech debt by type (hrs)" subtitle="SonarQube remediation effort">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={techDebt} layout="vertical" margin={{ top: 20, right: 20, left: 20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#333" horizontal={false} />
                <XAxis type="number" stroke="#666" tick={{ fill: '#888', fontSize: 12 }} />
                <YAxis dataKey="type" type="category" stroke="#666" tick={{ fill: '#888', fontSize: 12 }} width={80} />
                <Tooltip contentStyle={{ backgroundColor: '#252525', borderColor: '#444' }} />
                <Bar dataKey="hours" radius={[0, 4, 4, 0]}>
                  {techDebt?.map((entry: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={entry.type === 'Vulnerability' ? COLORS.vulnerability : entry.type === 'Code Smell' ? COLORS.codeSmell : COLORS.bug} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </div>

        {/* Tables Row 1 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card title="Snyk — top vulnerable packages" subtitle="By total issue count across all scans">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-gray-400 border-b border-gray-800">
                  <tr>
                    <th className="py-2 font-medium">Package</th>
                    <th className="py-2 font-medium">Issues</th>
                    <th className="py-2 font-medium">Max CVSS</th>
                    <th className="py-2 font-medium">Fixable</th>
                  </tr>
                </thead>
                <tbody>
                  {snykPackages?.map((pkg: any, i: number) => (
                    <tr key={i} className="border-b border-gray-800/50">
                      <td className="py-2 text-gray-300">{pkg.package}</td>
                      <td className="py-2">{pkg.issue_count}</td>
                      <td className="py-2">
                        <span className={cn("px-1.5 py-0.5 rounded text-xs", pkg.max_cvss >= 9 ? "bg-red-900/50 text-red-400" : pkg.max_cvss >= 7 ? "bg-orange-900/50 text-orange-400" : "bg-blue-900/50 text-blue-400")}>
                          {pkg.max_cvss.toFixed(1)}
                        </span>
                      </td>
                      <td className="py-2">
                        <span className={cn("px-1.5 py-0.5 rounded text-xs", pkg.fixable_count > 0 ? "bg-green-900/50 text-green-400" : "bg-gray-800 text-gray-400")}>
                          {pkg.fixable_count > 0 ? 'yes' : 'no'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <Card title="SonarQube — hotspot files" subtitle="Files with most issues across all scans">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-gray-400 border-b border-gray-800">
                  <tr>
                    <th className="py-2 font-medium">File</th>
                    <th className="py-2 font-medium">Issues</th>
                    <th className="py-2 font-medium">Volume</th>
                  </tr>
                </thead>
                <tbody>
                  {sonarHotspots?.map((file: any, i: number) => (
                    <tr key={i} className="border-b border-gray-800/50">
                      <td className="py-2 text-gray-300 truncate max-w-[200px]">{file.file}</td>
                      <td className="py-2">{file.issue_count}</td>
                      <td className="py-2 w-24">
                        <div className="h-1.5 w-full bg-gray-800 rounded overflow-hidden">
                          <div 
                            className="h-full bg-red-500" 
                            style={{ width: `${Math.min(100, (file.issue_count / 20) * 100)}%`, backgroundColor: i < 3 ? COLORS.critical : COLORS.medium }}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        {/* Tables Row 2 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card title="Snyk — issue status breakdown" subtitle="Fixability vs exploit maturity matrix">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-gray-400 border-b border-gray-800">
                  <tr>
                    <th className="py-2 font-medium">Severity</th>
                    <th className="py-2 font-medium">Count</th>
                    <th className="py-2 font-medium">Mature exploit</th>
                    <th className="py-2 font-medium">Has fix</th>
                  </tr>
                </thead>
                <tbody>
                  {snykStatus?.map((row: any, i: number) => (
                    <tr key={i} className="border-b border-gray-800/50">
                      <td className="py-2">
                        <span className={cn(
                          "px-2 py-0.5 rounded text-xs border",
                          row.severity === 'critical' ? "border-red-500/30 text-red-400" :
                          row.severity === 'high' ? "border-orange-500/30 text-orange-400" :
                          row.severity === 'medium' ? "border-blue-500/30 text-blue-400" :
                          "border-gray-500/30 text-gray-400"
                        )}>
                          {row.severity}
                        </span>
                      </td>
                      <td className="py-2">{row.count}</td>
                      <td className="py-2">{row.mature_exploit}</td>
                      <td className="py-2">{row.has_fix}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <Card title="SonarQube — issue resolution status" subtitle="Open, confirmed and reopened across all scans">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-gray-400 border-b border-gray-800">
                  <tr>
                    <th className="py-2 font-medium">Status</th>
                    <th className="py-2 font-medium">Count</th>
                    <th className="py-2 font-medium">%</th>
                    <th className="py-2 font-medium">Debt (hrs)</th>
                  </tr>
                </thead>
                <tbody>
                  {sonarResolution?.map((row: any, i: number) => (
                    <tr key={i} className="border-b border-gray-800/50">
                      <td className="py-2">
                        <span className={cn(
                          "px-2 py-0.5 rounded text-xs border",
                          row.status === 'OPEN' ? "border-red-500/30 text-red-400" :
                          row.status === 'REOPENED' ? "border-orange-500/30 text-orange-400" :
                          "border-green-500/30 text-green-400"
                        )}>
                          {row.status}
                        </span>
                      </td>
                      <td className="py-2">{row.count}</td>
                      <td className="py-2">{row.pct}%</td>
                      <td className="py-2">{row.debt_hrs}h</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

      </div>
    </div>
  );
}
