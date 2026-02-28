"use client"

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

interface HorizontalBarDataItem {
  name: string
  value: number
}

interface HorizontalBarChartProps {
  data: HorizontalBarDataItem[]
  title: string
  color?: string
}

function formatXAxis(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1)}M ₽`
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(0)}K ₽`
  }
  return `${value} ₽`
}

function formatTooltip(value: number): string {
  return `${value.toLocaleString()} ₽`
}

export function HorizontalBarChart({
  data,
  title,
  color = "#8b5cf6",
}: HorizontalBarChartProps) {
  const chartHeight = Math.max(320, data.length * 40 + 60)

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-base font-semibold">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div style={{ height: chartHeight }} className="w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              layout="vertical"
              margin={{ top: 5, right: 20, left: 10, bottom: 5 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                className="stroke-muted/30"
                horizontal={false}
              />
              <XAxis
                type="number"
                tickFormatter={formatXAxis}
                tick={{ fontSize: 12 }}
                className="text-muted-foreground"
              />
              <YAxis
                type="category"
                dataKey="name"
                tick={{ fontSize: 12 }}
                className="text-muted-foreground"
                width={100}
              />
              <Tooltip
                formatter={(value: unknown) => [formatTooltip(Number(value)), ""]}
                contentStyle={{
                  backgroundColor: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "8px",
                  color: "hsl(var(--card-foreground))",
                }}
              />
              <Bar
                dataKey="value"
                fill={color}
                radius={[0, 4, 4, 0]}
                maxBarSize={30}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}
