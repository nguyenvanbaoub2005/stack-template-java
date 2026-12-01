package com.example.app.config;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;

/**
 * Neon の接続文字列（postgresql://ロール:パスワード@ホスト[:ポート]/データベース?...）を、JDBC で使う形に分ける。
 *
 * <p>Neon の Java のガイドに合わせて、channel_binding は JDBC ドライバーの書き方（channelBinding）に直す。
 */
public record NeonUrl(String jdbcUrl, String username, String password) {

  public static NeonUrl parse(String url) {
    if (url == null || url.isBlank()) {
      throw new IllegalStateException("接続文字列が設定されていません。backend/.env を確認してください。");
    }
    URI uri = URI.create(url);
    if (uri.getRawUserInfo() == null || uri.getHost() == null) {
      throw new IllegalStateException(
          "接続文字列にロール名かホストがありません。backend/.env を確認してください（postgresql://ロール:パスワード@ホスト/データベース の形）。");
    }
    String[] userInfo = uri.getRawUserInfo().split(":", 2);
    String username = decode(userInfo[0]);
    String password = userInfo.length > 1 ? decode(userInfo[1]) : "";
    String query = uri.getRawQuery() == null ? "" : "?" + uri.getRawQuery();
    query = query.replace("channel_binding=", "channelBinding=");
    // ポート番号があれば残す（Neon には無いが、手元の PostgreSQL では付くことがある）
    String port = uri.getPort() == -1 ? "" : ":" + uri.getPort();
    String jdbcUrl = "jdbc:postgresql://" + uri.getHost() + port + uri.getRawPath() + query;
    return new NeonUrl(jdbcUrl, username, password);
  }

  private static String decode(String value) {
    return URLDecoder.decode(value, StandardCharsets.UTF_8);
  }
}
