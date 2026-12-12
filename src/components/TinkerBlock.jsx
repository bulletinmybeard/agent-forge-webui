import {
  Accordion,
  BarChart,
  BreakdownList,
  DiffView,
  DistributionBar,
  KeyValueTable,
  MetricComparison,
  Notice,
  ProgressSummary,
  ResultList,
  SimpleTable,
  Stats,
} from "../tinker";

const VIEWS = {
  Accordion,
  BarChart,
  BreakdownList,
  DiffView,
  DistributionBar,
  KeyValueTable,
  MetricComparison,
  Notice,
  ProgressSummary,
  ResultList,
  SimpleTable,
  Stats,
};

export default function TinkerBlock({ block }) {
  const View = VIEWS[block.component];
  if (!View) return null;
  return (
    <div className="tinker-block">
      <View {...block.props} />
    </div>
  );
}
