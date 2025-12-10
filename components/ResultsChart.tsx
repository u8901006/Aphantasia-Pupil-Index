import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { TrialResult, Condition, Phase } from '../types';

interface ResultsChartProps {
  results: TrialResult[];
}

const ResultsChart: React.FC<ResultsChartProps> = ({ results }) => {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!results.length || !svgRef.current) return;

    // Process data: Average pupil area per timestamp relative to phase start
    // We want to align all trials by Phase.
    // However, for simplicity, let's look at the IMAGERY phase specifically.

    const processCondition = (cond: Condition) => {
      const trials = results.filter(r => r.condition === cond);
      if (trials.length === 0) return [];

      // Normalize time for Imagery phase (Phase.IMAGERY)
      // Collect all data points that happened during Imagery
      const dataPoints = trials.flatMap(t => 
        t.data
          .filter(d => d.phase === Phase.IMAGERY)
          .map(d => ({ ...d, relativeTime: d.timestamp - t.data.find(x => x.phase === Phase.IMAGERY)?.timestamp! }))
      );

      // Bin data by 100ms
      const bins = d3.bin().value((d: any) => d.relativeTime).thresholds(60)(dataPoints);
      
      return bins.map(bin => ({
        time: bin.x0 || 0,
        value: d3.mean(bin, (d: any) => d.pupilArea) || 0
      })).filter(d => d.value > 0); // Filter empty bins
    };

    const brightData = processCondition(Condition.BRIGHT);
    const darkData = processCondition(Condition.DARK);

    // Setup Chart dimensions
    const margin = { top: 20, right: 30, bottom: 40, left: 50 };
    const width = 600 - margin.left - margin.right;
    const height = 300 - margin.top - margin.bottom;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    const g = svg
      .attr("width", width + margin.left + margin.right)
      .attr("height", height + margin.top + margin.bottom)
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    // Scales
    const allData = [...brightData, ...darkData];
    const x = d3.scaleLinear()
      .domain([0, 6000]) // 6 seconds of imagery
      .range([0, width]);

    const yMin = d3.min(allData, d => d.value) || 0;
    const yMax = d3.max(allData, d => d.value) || 100;
    
    // Add some padding to Y domain
    const y = d3.scaleLinear()
      .domain([yMin * 0.9, yMax * 1.1])
      .range([height, 0]);

    // Axes
    g.append("g")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(x).ticks(6).tickFormat(d => `${d.valueOf() / 1000}s`))
      .attr("color", "#9ca3af");

    g.append("g")
      .call(d3.axisLeft(y))
      .attr("color", "#9ca3af");

    // Line Generator
    const line = d3.line<{time: number, value: number}>()
      .curve(d3.curveBasis) // Smooth the noisy data
      .x(d => x(d.time))
      .y(d => y(d.value));

    // Draw Lines
    if (brightData.length) {
      g.append("path")
        .datum(brightData)
        .attr("fill", "none")
        .attr("stroke", "#fbbf24") // Amber-400 for Bright
        .attr("stroke-width", 3)
        .attr("d", line);
    }

    if (darkData.length) {
      g.append("path")
        .datum(darkData)
        .attr("fill", "none")
        .attr("stroke", "#60a5fa") // Blue-400 for Dark
        .attr("stroke-width", 3)
        .attr("d", line);
    }

    // Legend
    g.append("circle").attr("cx", width - 100).attr("cy", 10).attr("r", 4).style("fill", "#fbbf24");
    g.append("text").attr("x", width - 90).attr("y", 10).text("Bright Imagery").style("font-size", "12px").style("fill", "#fbbf24").attr("alignment-baseline", "middle");
    g.append("circle").attr("cx", width - 100).attr("cy", 30).attr("r", 4).style("fill", "#60a5fa");
    g.append("text").attr("x", width - 90).attr("y", 30).text("Dark Imagery").style("font-size", "12px").style("fill", "#60a5fa").attr("alignment-baseline", "middle");

    // X-Axis Label
    g.append("text")
        .attr("x", width / 2)
        .attr("y", height + 35)
        .attr("text-anchor", "middle")
        .style("fill", "#9ca3af")
        .style("font-size", "12px")
        .text("Time (seconds)");

    // Y-Axis Label
    g.append("text")
        .attr("transform", "rotate(-90)")
        .attr("y", -40)
        .attr("x", -height / 2)
        .attr("text-anchor", "middle")
        .style("fill", "#9ca3af")
        .style("font-size", "12px")
        .text("Est. Pupil Area (px)");

  }, [results]);

  return (
    <div className="w-full bg-neutral-800 p-4 rounded-xl border border-neutral-700 shadow-lg">
      <h3 className="text-lg font-bold text-white mb-4">Pupillary Response During Imagery</h3>
      <div className="overflow-x-auto">
        <svg ref={svgRef} className="mx-auto block"></svg>
      </div>
    </div>
  );
};

export default ResultsChart;