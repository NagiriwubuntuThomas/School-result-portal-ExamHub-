<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform">
    <xsl:output method="html" encoding="UTF-8" indent="yes"/>

    <xsl:key name="module-by-code" match="module" use="@code"/>

    <xsl:template match="/">
        <html lang="en">
            <head>
                <meta charset="UTF-8"/>
                <title>Class Lists by Module</title>
                <style>
                    body { font-family: Arial, sans-serif; color: #1E293B; margin: 18px; }
                    h1 { color: #101B3F; }
                    h2 { color: #2563EB; margin-top: 24px; font-size: 17px; }
                    table { width: 100%; border-collapse: collapse; }
                    th, td { border: 1px solid #E2E8F0; padding: 7px; text-align: left; font-size: 13px; }
                    th { background: #F1F5F9; }
                </style>
            </head>
            <body>
                <h1>Class Lists by Module</h1>
                <p>
                    <xsl:value-of select="/resultsExport/@university"/>
                    <xsl:text> | </xsl:text>
                    <xsl:value-of select="/resultsExport/@academicYear"/>
                </p>

                <xsl:for-each select="/resultsExport/students/student/modules/module[
                    generate-id() = generate-id(key('module-by-code', @code)[1])]">
                    <xsl:variable name="currentCode" select="@code"/>
                    <xsl:variable name="firstName" select="moduleName"/>

                    <h2>
                        <xsl:value-of select="$currentCode"/>
                        <xsl:text> - </xsl:text>
                        <xsl:value-of select="$firstName"/>
                    </h2>

                    <table>
                        <thead>
                            <tr>
                                <th>Registration Number</th>
                                <th>Student Name</th>
                                <th>CA</th>
                                <th>Exam</th>
                                <th>Total</th>
                                <th>Grade</th>
                            </tr>
                        </thead>
                        <tbody>
                            <xsl:for-each select="/resultsExport/students/student[modules/module[@code = $currentCode]]">
                                <xsl:variable name="row" select="modules/module[@code = $currentCode]"/>
                                <tr>
                                    <td><xsl:value-of select="@regNumber"/></td>
                                    <td><xsl:value-of select="name"/></td>
                                    <td><xsl:value-of select="$row/caMark"/></td>
                                    <td><xsl:value-of select="$row/examMark"/></td>
                                    <td><xsl:value-of select="$row/total"/></td>
                                    <td><xsl:value-of select="$row/grade"/></td>
                                </tr>
                            </xsl:for-each>
                        </tbody>
                    </table>
                </xsl:for-each>
            </body>
        </html>
    </xsl:template>
</xsl:stylesheet>
