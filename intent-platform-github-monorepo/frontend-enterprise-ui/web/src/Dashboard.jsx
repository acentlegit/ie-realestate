
import { LineChart, Line, XAxis, YAxis } from 'recharts';

const data = [
  { name: 'Mon', offers: 4 },
  { name: 'Tue', offers: 7 },
  { name: 'Wed', offers: 5 }
];

export default function Dashboard() {
  return (
    <div>
      <h2>Platform KPIs</h2>
      <LineChart width={300} height={200} data={data}>
        <Line type="monotone" dataKey="offers" stroke="#1976d2" />
        <XAxis dataKey="name" />
        <YAxis />
      </LineChart>
    </div>
  );
}
