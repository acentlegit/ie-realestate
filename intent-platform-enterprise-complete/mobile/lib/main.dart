
import 'package:flutter/material.dart';
import 'package:flutter_appauth/flutter_appauth.dart';
import 'package:http/http.dart' as http;
import 'dart:convert';

final appAuth = FlutterAppAuth();

void main() => runApp(const App());

class App extends StatelessWidget {
  const App({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      home: Scaffold(
        appBar: AppBar(title: const Text('Intent Mobile')),
        body: Center(
          child: ElevatedButton(
            child: const Text('Login & Submit'),
            onPressed: () async {
              final result = await appAuth.authorizeAndExchangeCode(
                AuthorizationTokenRequest(
                  'intent-mobile',
                  'com.example:/oauth',
                  issuer: 'http://localhost:8080/realms/intent'
                )
              );
              await http.post(
                Uri.parse('http://10.0.2.2:8000/intent/make_offer'),
                headers: {
                  'Authorization': 'Bearer ${result?.accessToken}',
                  'Content-Type': 'application/json'
                },
                body: jsonEncode({"property_id":"p-1","offer_price":700000})
              );
            }
          ),
        ),
      ),
    );
  }
}
