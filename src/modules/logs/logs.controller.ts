import { Controller, Get, Query, Param, Logger } from "@nestjs/common";
import { ApiTags, ApiOperation, ApiQuery } from "@nestjs/swagger";
import * as fs from "fs";
import * as path from "path";

@ApiTags("Logs")
@Controller("logs")
export class LogsController {
  private readonly logger = new Logger(LogsController.name);

  @Get()
  @ApiOperation({ summary: "Get recent log entries" })
  @ApiQuery({
    name: "level",
    required: false,
    description: "Filter by log level (error, warn, info, debug)",
  })
  @ApiQuery({
    name: "limit",
    required: false,
    description: "Number of entries to return (default: 100)",
  })
  @ApiQuery({
    name: "context",
    required: false,
    description: "Filter by context/service name",
  })
  getRecentLogs(
    @Query("level") level?: string,
    @Query("limit") limit?: string,
    @Query("context") context?: string
  ) {
    this.logger.log(
      `Logs accessed with filters: level=${level}, limit=${limit}, context=${context}`
    );

    try {
      const logsDir = "./logs";
      const maxLines = parseInt(limit || "100", 10);

      // Get the most recent combined log file
      const logFiles = fs
        .readdirSync(logsDir)
        .filter((file) => file.includes("combined-"))
        .sort()
        .reverse();

      if (logFiles.length === 0) {
        return { logs: [], total: 0 };
      }

      const latestLogFile = path.join(logsDir, logFiles[0]);
      const logContent = fs.readFileSync(latestLogFile, "utf8");
      const lines = logContent.split("\n").filter((line) => line.trim());

      let filteredLogs = lines
        .map((line) => {
          try {
            return JSON.parse(line);
          } catch (e) {
            return null;
          }
        })
        .filter((log) => log !== null);

      // Apply filters
      if (level) {
        filteredLogs = filteredLogs.filter((log) => log.level === level);
      }

      if (context) {
        filteredLogs = filteredLogs.filter(
          (log) =>
            log.context &&
            log.context.toLowerCase().includes(context.toLowerCase())
        );
      }

      // Get most recent entries
      const recentLogs = filteredLogs.slice(-maxLines).reverse();

      return {
        logs: recentLogs,
        total: recentLogs.length,
        file: logFiles[0],
        filters: { level, limit: maxLines, context },
      };
    } catch (error) {
      this.logger.error(
        `Failed to retrieve logs: ${error.message}`,
        error.stack,
        "LogsController"
      );
      return {
        logs: [],
        total: 0,
        error: "Failed to retrieve logs",
      };
    }
  }

  @Get("files")
  @ApiOperation({ summary: "List available log files" })
  getLogFiles() {
    try {
      const logsDir = "./logs";

      if (!fs.existsSync(logsDir)) {
        return { files: [] };
      }

      const files = fs.readdirSync(logsDir).map((fileName) => {
        const filePath = path.join(logsDir, fileName);
        const stats = fs.statSync(filePath);

        return {
          name: fileName,
          size: stats.size,
          sizeFormatted: `${(stats.size / 1024).toFixed(2)} KB`,
          created: stats.birthtime,
          modified: stats.mtime,
          type: fileName.includes("error")
            ? "error"
            : fileName.includes("debug")
              ? "debug"
              : fileName.includes("http")
                ? "http"
                : "combined",
        };
      });

      return {
        files: files.sort(
          (a, b) => b.modified.getTime() - a.modified.getTime()
        ),
        totalFiles: files.length,
        totalSize: files.reduce((acc, file) => acc + file.size, 0),
      };
    } catch (error) {
      this.logger.error(
        `Failed to list log files: ${error.message}`,
        error.stack,
        "LogsController"
      );
      return { files: [], error: "Failed to list log files" };
    }
  }

  @Get("stats")
  @ApiOperation({ summary: "Get logging statistics" })
  getLogStats() {
    try {
      const stats = {
        timestamp: new Date().toISOString(),
        logLevels: {
          error: 0,
          warn: 0,
          info: 0,
          debug: 0,
          http: 0,
        },
        contexts: {},
        totalEntries: 0,
        fileStats: {},
      };

      const logsDir = "./logs";

      if (!fs.existsSync(logsDir)) {
        return stats;
      }

      const files = fs.readdirSync(logsDir);

      files.forEach((fileName) => {
        try {
          const filePath = path.join(logsDir, fileName);
          const fileStats = fs.statSync(filePath);

          (stats.fileStats as any)[fileName] = {
            size: fileStats.size,
            lines: 0,
            lastModified: fileStats.mtime,
          };

          if (fileName.includes("combined-")) {
            // Count entries in combined log
            const content = fs.readFileSync(filePath, "utf8");
            const lines = content.split("\n").filter((line) => line.trim());
            (stats.fileStats as any)[fileName].lines = lines.length;
            stats.totalEntries += lines.length;

            // Sample some lines to get level and context distribution
            const sampleSize = Math.min(1000, lines.length);
            const sampleLines = lines.slice(-sampleSize);

            sampleLines.forEach((line) => {
              try {
                const logEntry = JSON.parse(line);
                if (logEntry.level) {
                  (stats.logLevels as any)[logEntry.level] =
                    ((stats.logLevels as any)[logEntry.level] || 0) + 1;
                }
                if (logEntry.context) {
                  (stats.contexts as any)[logEntry.context] =
                    ((stats.contexts as any)[logEntry.context] || 0) + 1;
                }
              } catch (e) {
                // Ignore malformed log entries
              }
            });
          }
        } catch (error) {
          // Skip files that can't be processed
        }
      });

      this.logger.log(
        `Log stats generated: ${stats.totalEntries} entries across ${files.length} files`
      );

      return stats;
    } catch (error) {
      this.logger.error(
        `Failed to generate log stats: ${error.message}`,
        error.stack,
        "LogsController"
      );
      return { error: "Failed to generate log statistics" };
    }
  }

  @Get("search")
  @ApiOperation({ summary: "Search logs by keyword" })
  @ApiQuery({ name: "q", required: true, description: "Search query" })
  @ApiQuery({
    name: "limit",
    required: false,
    description: "Number of results (default: 50)",
  })
  searchLogs(@Query("q") query: string, @Query("limit") limit?: string) {
    if (!query) {
      return { results: [], total: 0, error: "Search query is required" };
    }

    this.logger.log(`Log search performed: query="${query}", limit=${limit}`);

    try {
      const logsDir = "./logs";
      const maxResults = parseInt(limit || "50", 10);
      const searchTerm = query.toLowerCase();

      const results: any[] = [];

      // Search in combined log files
      const logFiles = fs
        .readdirSync(logsDir)
        .filter((file) => file.includes("combined-"))
        .sort()
        .reverse()
        .slice(0, 5); // Search only the 5 most recent files

      for (const fileName of logFiles) {
        if (results.length >= maxResults) break;

        const filePath = path.join(logsDir, fileName);
        const content = fs.readFileSync(filePath, "utf8");
        const lines = content.split("\n");

        for (
          let index = 0;
          index < lines.length && results.length < maxResults;
          index++
        ) {
          const line = lines[index];
          if (line.toLowerCase().includes(searchTerm)) {
            try {
              const logEntry = JSON.parse(line);
              results.push({
                ...logEntry,
                file: fileName,
                lineNumber: index + 1,
              });
            } catch (e) {
              // For non-JSON lines, include raw text
              results.push({
                message: line,
                file: fileName,
                lineNumber: index + 1,
                level: "raw",
              });
            }
          }
        }
      }

      return {
        results: results.slice(0, maxResults),
        total: results.length,
        query,
        filesSearched: logFiles.length,
      };
    } catch (error) {
      this.logger.error(
        `Failed to search logs: ${error.message}`,
        error.stack,
        "LogsController"
      );
      return {
        results: [],
        total: 0,
        error: "Failed to search logs",
      };
    }
  }
}
