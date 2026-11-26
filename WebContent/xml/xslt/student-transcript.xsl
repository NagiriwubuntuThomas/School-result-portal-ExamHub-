<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform">
    <xsl:output method="html" encoding="UTF-8" indent="yes"/>

    <xsl:param name="regNumber" select="''"/>

    <xsl:template match="/">
        <html lang="en">
            <head>
                <meta charset="UTF-8"/>
                <title>Student Transcript</title>
                <style>
                    body { font-family: Arial, sans-serif; color: #1E293B; margin: 18px; }
                    h1 { color: #101B3F; margin-bottom: 4px; }
                    .meta { color: #64748B; margin-bottom: 18px; }
                    .identity { display: flex; gap: 28px; margin-bottom: 18px; flex-wrap: wrap; }
                    .identity div { min-width: 180px; }
                    .label { display: block; font-size: 11px; color: #64748B; text-transform: uppercase; }
                    table { width: 100%; border-collapse: collapse; }
                    th, td { border: 1px solid #E2E8F0; padding: 8px; text-align: left; font-size: 13px; }
                    th { background: #F1F5F9; color: #101B3F; }
                    .average { margin-top: 16px; font-weight: bold; color: #101B3F; }
                </style>
            </head>
            <body>
                <xsl:for-each select="/resultsExport/students/student[(@regNumber = $regNumber) or ($regNumber = '')]">
                    <h1>Academic Transcript</h1>
                    <div class="meta">
                        <xsl:value-of select="/resultsExport/@university"/>
                        <xsl:text> | </xsl:text>
                        <xsl:value-of select="/resultsExport/@academicYear"/>
                    </div>

                    <div class="identity">
                        <div>
                            <span class="label">Student Name</span>
                            <strong><xsl:value-of select="name"/></strong>
                        </div>
                        <div>
                            <span class="label">Registration Number</span>
                            <strong><xsl:value-of select="@regNumber"/></strong>
                        </div>
                        <div>
                            <span class="label">Programme</span>
                            <strong><xsl:value-of select="@programme"/></strong>
                        </div>
                    </div>

                    <table>
                        <thead>
                            <tr>
                                <th>Code</th>
                                <th>Module</th>
                                <th>Credits</th>
                                <th>CA /40</th>
                                <th>Exam /60</th>
                                <th>Total /100</th>
                                <th>Grade</th>
                                <th>Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            <xsl:for-each select="modules/module">
                                <tr>
                                    <td><xsl:value-of select="@code"/></td>
                                    <td><xsl:value-of select="moduleName"/></td>
                                    <td><xsl:value-of select="@credits"/></td>
                                    <td><xsl:value-of select="caMark"/></td>
                                    <td><xsl:value-of select="examMark"/></td>
                                    <td><xsl:value-of select="total"/></td>
                                    <td><xsl:value-of select="grade"/></td>
                                    <td><xsl:value-of select="status"/></td>
                                </tr>
                            </xsl:for-each>
                        </tbody>
                    </table>

                    <p class="average">
                        Credit-weighted average:
                        <xsl:text> </xsl:text>
                        <xsl:value-of select="@creditWeightedAverage"/>
                    </p>
                </xsl:for-each>
            </body>
        </html>
    </xsl:template>
</xsl:stylesheet>
