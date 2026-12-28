'use client';

import { type ReactNode, useId, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

/** A chart with the same numbers available as a table. */
export function ChartCard({ title, description, columns, rows, children }: {
  title: string;
  description?: string;
  columns: string[];
  rows: (string | number)[][];
  children: ReactNode;
}) {
  const [asTable, setAsTable] = useState(false);
  const id = useId();
  return (
    <Card className="min-w-0">
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div className="min-w-0 space-y-1.5">
          <CardTitle id={id}>{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </div>
        <Button variant="ghost" size="sm" aria-pressed={asTable} onClick={() => setAsTable((value) => !value)}>
          {asTable ? 'Show chart' : 'Show table'}
        </Button>
      </CardHeader>
      <CardContent>
        {asTable ? (
          <div className="max-h-80 overflow-y-auto">
            <Table aria-labelledby={id}>
              <TableHeader>
                <TableRow>{columns.map((column, index) => <TableHead key={column} className={index ? 'text-right' : ''}>{column}</TableHead>)}</TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row[0]}>
                    {row.map((cell, index) => <TableCell key={columns[index]} className={index ? 'text-right tabular-nums' : ''}>{cell}</TableCell>)}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : children}
      </CardContent>
    </Card>
  );
}
