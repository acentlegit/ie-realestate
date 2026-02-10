
import 'package:flutter/material.dart';
import 'package:flutter_appauth/flutter_appauth.dart';
import 'package:charts_flutter/flutter.dart' as charts;

void main() => runApp(const App());

class App extends StatelessWidget {
  const App({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      theme: ThemeData(primarySwatch: Colors.blue),
      home: Scaffold(
        appBar: AppBar(title: const Text('Intent Mobile')),
        body: Column(children: [
          const Text('Offers per Day'),
          Expanded(child: charts.BarChart([
            charts.Series(
              id: 'Offers',
              data: [
                {'day': 'Mon', 'count': 4},
                {'day': 'Tue', 'count': 7}
              ],
              domainFn: (d, _) => d['day'],
              measureFn: (d, _) => d['count'],
            )
          ]))
        ]),
      ),
    );
  }
}
