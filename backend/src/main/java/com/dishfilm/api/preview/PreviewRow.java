package com.dishfilm.api.preview;

import org.springframework.jdbc.core.RowMapper;

/** Raw row from the previews table. */
public record PreviewRow(
    String id,
    String userId,
    String uploadId,
    String status,
    int progress,
    String provider,
    String providerTaskId,
    String inputJson,
    String resultJson,
    String error,
    boolean saved,
    String createdAt,
    String updatedAt) {

  public static final RowMapper<PreviewRow> MAPPER =
      (rs, rowNum) ->
          new PreviewRow(
              rs.getString("id"),
              rs.getString("user_id"),
              rs.getString("upload_id"),
              rs.getString("status"),
              rs.getInt("progress"),
              rs.getString("provider"),
              rs.getString("provider_task_id"),
              rs.getString("input_json"),
              rs.getString("result_json"),
              rs.getString("error"),
              rs.getInt("saved") == 1,
              rs.getString("created_at"),
              rs.getString("updated_at"));
}
