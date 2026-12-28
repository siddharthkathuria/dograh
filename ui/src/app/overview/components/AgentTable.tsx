import Link from 'next/link';

import type { AgentCallTotals } from '@/client/types.gen';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

import { formatDuration, formatRate } from './format';

export function AgentTable({ agents, agentCount }: { agents: AgentCallTotals[]; agentCount: number }) {
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>By agent</CardTitle>
        {agentCount > agents.length && <CardDescription>The {agents.length} busiest of {agentCount} agents.</CardDescription>}
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Agent</TableHead>
              <TableHead className="text-right">Calls</TableHead>
              <TableHead className="text-right">Reached a person</TableHead>
              <TableHead className="text-right">Average conversation</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {agents.map((agent) => (
              <TableRow key={agent.workflow_id}>
                <TableCell className="max-w-64 truncate font-medium">
                  <Link href={`/workflow/${agent.workflow_id}`} className="underline-offset-4 hover:underline">{agent.name}</Link>
                </TableCell>
                <TableCell className="text-right tabular-nums">{agent.calls.toLocaleString()}</TableCell>
                <TableCell className="text-right tabular-nums">{formatRate(agent.connect_rate)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatDuration(agent.average_seconds)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
